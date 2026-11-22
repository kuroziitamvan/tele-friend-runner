import { createFileRoute } from '@tanstack/react-router';
import { createClient } from '@supabase/supabase-js';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/telegram';
const OWNER = '@jeperiy';

function errorDetails(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try { return JSON.stringify(error); } catch { return String(error); }
}

let _sb: any = null;
function sb(): any {
  if (!process.env.TELEFRIEND_SUPABASE_URL) throw new Error('Env TELEFRIEND_SUPABASE_URL belum disetel');
  if (!process.env.TELEFRIEND_SUPABASE_SERVICE_ROLE_KEY) throw new Error('Env TELEFRIEND_SUPABASE_SERVICE_ROLE_KEY belum disetel');
  if (!_sb) {
    _sb = createClient(
      process.env.TELEFRIEND_SUPABASE_URL!,
      process.env.TELEFRIEND_SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  }
  return _sb;
}

async function updateBotProfile() {
  const { data: settings, error } = await sb()
    .from('bot_settings')
    .select('bot_started_at, bot_bio_updated_at')
    .eq('id', 1)
    .maybeSingle();

  if (error) throw error;
  if (!settings?.bot_started_at) {
    return { ok: false, error: 'bot_started_at belum tersedia di bot_settings' };
  }

  const lastUpdate = settings.bot_bio_updated_at
    ? new Date(settings.bot_bio_updated_at).getTime()
    : 0;
  // Batasi endpoint publik agar bio tidak bisa dipaksa berubah berkali-kali.
  if (Date.now() - lastUpdate < 55 * 60 * 1000) {
    return { ok: true, skipped: 'bio baru saja diperbarui' };
  }

  const startedAt = new Date(settings.bot_started_at).getTime();
  const runtimeHours = Math.max(0, Math.floor((Date.now() - startedAt) / 3600000));
  const description = `⚡ Online • Runtime: ${runtimeHours} Jam • Owner: ${OWNER}`;

  if (!process.env.LOVABLE_API_KEY) throw new Error('Env LOVABLE_API_KEY belum disetel');
  if (!process.env.TELEGRAM_API_KEY) throw new Error('Env TELEGRAM_API_KEY belum disetel');

  const response = await fetch(`${GATEWAY_URL}/setMyShortDescription`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.LOVABLE_API_KEY}`,
      'X-Connection-Api-Key': process.env.TELEGRAM_API_KEY!,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ short_description: description }),
  });
  const raw = await response.text();
  let result: any;
  try { result = JSON.parse(raw); } catch { result = { ok: false, description: raw }; }

  if (!response.ok || result?.ok !== true) {
    console.error('Telegram setMyShortDescription failed:', response.status, result);
    return { ok: false, error: result?.description ?? `HTTP ${response.status}` };
  }

  const { error: updateError } = await sb()
    .from('bot_settings')
    .update({ bot_bio_updated_at: new Date().toISOString() })
    .eq('id', 1);
  if (updateError) throw updateError;

  return { ok: true, runtime_hours: runtimeHours, description };
}

export const Route = createFileRoute('/api/public/telegram/profile')({
  server: {
    handlers: {
      GET: async () => {
        try {
          return Response.json(await updateBotProfile());
        } catch (error) {
          console.error('Bot profile updater failed:', error);
          return Response.json({ ok: false, error: errorDetails(error) }, { status: 500 });
        }
      },
      POST: async () => {
        try {
          return Response.json(await updateBotProfile());
        } catch (error) {
          console.error('Bot profile updater failed:', error);
          return Response.json({ ok: false, error: errorDetails(error) }, { status: 500 });
        }
      },
    },
  },
});
