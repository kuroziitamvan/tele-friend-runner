import { createHash } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULT_PROCESSOR_URL =
  'https://tele-friend-runner.lovable.app/api/public/telegram/webhook';
const TELEGRAM_API_BASE = 'https://api.telegram.org';
const TELEGRAM_LONG_POLL_SECONDS = 50;
const REQUEST_TIMEOUT_MS = 65_000;

export function deriveWebhookSecret(apiKey) {
  return createHash('sha256')
    .update(`telegram-webhook:${apiKey}`)
    .digest('base64url');
}

export function readConfig(env = process.env) {
  const missing = ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_API_KEY'].filter(
    (name) => !env[name]?.trim(),
  );
  if (missing.length > 0) {
    throw new Error(`Panel environment is missing: ${missing.join(', ')}`);
  }

  const processorUrl = new URL(
    env.TELEGRAM_PROCESSOR_URL?.trim() || DEFAULT_PROCESSOR_URL,
  );
  if (
    processorUrl.protocol !== 'https:' ||
    processorUrl.username ||
    processorUrl.password ||
    processorUrl.search ||
    processorUrl.hash
  ) {
    throw new Error('TELEGRAM_PROCESSOR_URL must be a clean HTTPS URL.');
  }

  return {
    botToken: env.TELEGRAM_BOT_TOKEN.trim(),
    apiKey: env.TELEGRAM_API_KEY.trim(),
    processorUrl: processorUrl.toString(),
    takeOverWebhook: env.TAKEOVER_WEBHOOK?.trim().toLowerCase() === 'true',
    offsetPath: resolve(env.TELEGRAM_OFFSET_FILE?.trim() || '.telegram-poll-offset'),
  };
}

async function loadOffset(path) {
  try {
    const raw = (await readFile(path, 'utf8')).trim();
    const offset = Number(raw);
    if (!/^\d+$/.test(raw) || !Number.isSafeInteger(offset)) {
      throw new Error('The saved Telegram cursor is invalid; refusing to reset it.');
    }
    return offset;
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return undefined;
    }
    throw error;
  }
}

async function saveOffset(path, offset) {
  const temporaryPath = `${path}.${process.pid}.tmp`;
  await writeFile(temporaryPath, `${offset}\n`, { mode: 0o600 });
  await rename(temporaryPath, path);
}

function makeTelegramClient(token) {
  return async function telegram(method, body = {}, signal) {
    let response;
    try {
      response = await fetch(`${TELEGRAM_API_BASE}/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        ...(signal ? { signal } : {}),
      });
    } catch {
      throw new Error(`Telegram request failed: ${method}`);
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error(`Telegram returned an invalid response: ${method}`);
    }

    if (!response.ok || payload?.ok !== true) {
      const code = Number.isInteger(payload?.error_code) ? `, code ${payload.error_code}` : '';
      throw new Error(`Telegram rejected ${method} (HTTP ${response.status}${code}).`);
    }
    return payload.result;
  };
}

async function forwardUpdate(config, update) {
  try {
    const response = await fetch(config.processorUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Telegram-Bot-Api-Secret-Token': deriveWebhookSecret(config.apiKey),
      },
      body: JSON.stringify(update),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`Bot handler rejected an update (HTTP ${response.status}).`);
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Bot handler rejected')) {
      throw error;
    }
    throw new Error('Could not reach the existing bot handler.');
  }
}

function wait(milliseconds) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, milliseconds));
}

export async function runBotRunner() {
  const config = readConfig();
  const telegram = makeTelegramClient(config.botToken);
  let running = true;
  let activePollController;
  let offset = await loadOffset(config.offsetPath);

  const stop = () => {
    running = false;
    activePollController?.abort();
    console.log('Stopping Telegram panel runner.');
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);

  try {
    const bot = await telegram('getMe');
    const webhook = await telegram('getWebhookInfo');

    if (webhook?.url) {
      if (!config.takeOverWebhook) {
        throw new Error(
          'Telegram still has an active webhook. Set TAKEOVER_WEBHOOK=true to switch to panel polling.',
        );
      }
      await telegram('deleteWebhook', { drop_pending_updates: false });
      const afterDelete = await telegram('getWebhookInfo');
      if (afterDelete?.url) {
        throw new Error('Telegram webhook could not be cleared; the poller did not start.');
      }
    }

    console.log(
      `Node runner connected to @${bot?.username || 'bot'}; stock and bot commands stay in the existing app.`,
    );
    let retryDelay = 1_000;

    while (running) {
      const controller = new AbortController();
      activePollController = controller;
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        const updates = await telegram(
          'getUpdates',
          {
            ...(offset === undefined ? {} : { offset }),
            timeout: TELEGRAM_LONG_POLL_SECONDS,
            allowed_updates: ['message', 'callback_query'],
          },
          controller.signal,
        );
        retryDelay = 1_000;

        if (!Array.isArray(updates)) {
          throw new Error('Telegram returned an invalid updates list.');
        }

        for (const update of updates) {
          if (!running) break;
          if (!Number.isSafeInteger(update?.update_id)) {
            throw new Error('Telegram returned an update without a valid ID.');
          }
          await forwardUpdate(config, update);
          offset = update.update_id + 1;
          await saveOffset(config.offsetPath, offset);
        }
      } catch (error) {
        if (running) {
          console.error(error instanceof Error ? error.message : 'Polling failed.');
          await wait(retryDelay);
          retryDelay = Math.min(retryDelay * 2, 30_000);
        }
      } finally {
        clearTimeout(timeout);
        if (activePollController === controller) activePollController = undefined;
      }
    }
  } finally {
    process.removeListener('SIGINT', stop);
    process.removeListener('SIGTERM', stop);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runBotRunner().catch((error) => {
    console.error(error instanceof Error ? error.message : 'Runner failed to start.');
    process.exitCode = 1;
  });
}