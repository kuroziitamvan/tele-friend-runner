import { createFileRoute } from '@tanstack/react-router';
import { createHash, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/telegram';

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function webhookSecret(apiKey: string): string {
  return createHash('sha256').update(`telegram-webhook:${apiKey}`).digest('base64url');
}

function authorized(request: Request): boolean {
  const configured = process.env.CONTROL_PANEL_SECRET;
  const supplied = request.headers.get('x-control-secret') ?? '';
  return Boolean(configured && configured.length >= 32 && supplied && safeEqual(configured, supplied));
}

async function telegram(method: string, body?: Record<string, unknown>) {
  const apiKey = process.env.TELEGRAM_API_KEY;
  const lovableKey = process.env.LOVABLE_API_KEY;
  if (!apiKey || !lovableKey) throw new Error('Kredensial Telegram belum dikonfigurasi di server.');
  const response = await fetch(`${GATEWAY_URL}/${method}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      'X-Connection-Api-Key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body ?? {}),
  });
  const result = await response.json().catch(() => ({})) as { ok?: boolean; description?: string; result?: any };
  if (!response.ok || result.ok === false) {
    throw new Error(result.description || `Telegram API gagal (${response.status}).`);
  }
  return result.result;
}

function supabaseAdmin() {
  const url = process.env.TELEFRIEND_SUPABASE_URL;
  const key = process.env.TELEFRIEND_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const Route = createFileRoute('/api/admin/bot-control')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!authorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 });
        try {
          const info = await telegram('getWebhookInfo');
          const url = String(info?.url ?? '');
          const configuredUrl = process.env.TELEGRAM_WEBHOOK_URL ?? '';
          const active = Boolean(url && configuredUrl && url.replace(/\/$/, '') === configuredUrl.replace(/\/$/, ''));
          const db = supabaseAdmin();
          let users: unknown[] = [];
          let events: unknown[] = [];
          if (db) {
            const { data } = await db.from('bot_users')
              .select('chat_id, username, first_name, message_count, first_seen_at, last_seen_at, chat_type')
              .order('chat_id', { ascending: false })
              .limit(200);
            users = data ?? [];
            const { data: eventData } = await db.from('bot_monitor_events').select('id, level, source, message, created_at').order('created_at', { ascending: false }).limit(100);
            events = eventData ?? [];
          }
          return Response.json({
            ok: true,
            status: active ? 'active' : url ? 'different_webhook' : 'stopped',
            webhook: { active, pending_updates: info?.pending_update_count ?? null, last_error: info?.last_error_message ?? null, last_error_date: info?.last_error_date ?? null },
            users,
            events,
            users_available: Boolean(db),
          });
        } catch (error) {
          return Response.json({ error: error instanceof Error ? error.message : 'Gagal membaca status.' }, { status: 502 });
        }
      },
      POST: async ({ request }) => {
        if (!authorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 });
        try {
          const body = await request.json().catch(() => ({})) as { action?: string };
          const action = body.action;
          if (!['start', 'stop', 'restart'].includes(action ?? '')) {
            return Response.json({ error: 'Aksi tidak valid.' }, { status: 400 });
          }
          const apiKey = process.env.TELEGRAM_API_KEY;
          const webhookUrl = process.env.TELEGRAM_WEBHOOK_URL;
          if (!apiKey || !webhookUrl) {
            return Response.json({ error: 'Lengkapi TELEGRAM_API_KEY dan TELEGRAM_WEBHOOK_URL pada server secrets.' }, { status: 503 });
          }
          if (action === 'stop') {
            await telegram('deleteWebhook', { drop_pending_updates: false });
          } else {
            if (action === 'restart') {
              await telegram('deleteWebhook', { drop_pending_updates: false });
            }
            await telegram('setWebhook', {
              url: webhookUrl,
              secret_token: webhookSecret(apiKey),
              allowed_updates: ['message', 'edited_message', 'callback_query'],
              drop_pending_updates: false,
            });
          }
          const info = await telegram('getWebhookInfo');
          const active = Boolean(info?.url);
          const db = supabaseAdmin();
          if (db) {
            await db.from('bot_monitor_events').insert({
              level: 'info',
              source: 'control-panel',
              message: action === 'start' ? 'Webhook diaktifkan' : action === 'stop' ? 'Webhook dinonaktifkan' : 'Webhook dipasang ulang',
              created_at: new Date().toISOString(),
            }).then(() => undefined).catch(() => undefined);
          }
          return Response.json({ ok: true, action, status: active ? 'active' : 'stopped', webhook: { pending_updates: info?.pending_update_count ?? null, last_error: info?.last_error_message ?? null } });
        } catch (error) {
          return Response.json({ error: error instanceof Error ? error.message : 'Aksi gagal.' }, { status: 502 });
        }
      },
    },
  },
});
