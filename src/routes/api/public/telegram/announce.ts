import { createFileRoute } from '@tanstack/react-router';
import { createClient } from '@supabase/supabase-js';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/telegram';

let _sb: any = null;
function sb(): any {
  if (!_sb) {
    _sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _sb;
}

function todayJakarta(): string {
  const now = new Date();
  const jkt = new Date(now.getTime() + (7 * 60 - now.getTimezoneOffset()) * 60000);
  return jkt.toISOString().slice(0, 10);
}

async function tg(method: string, body: unknown) {
  const res = await fetch(`${GATEWAY_URL}/${method}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.LOVABLE_API_KEY}`,
      'X-Connection-Api-Key': process.env.TELEGRAM_API_KEY!,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  try { return JSON.parse(text); } catch { return { ok: false, raw: text }; }
}

async function runAnnounce(): Promise<{ ok: boolean; skipped?: string; sent?: boolean }> {
  const { data: s } = await sb().from('bot_settings').select('*').eq('id', 1).maybeSingle();
  if (!s) return { ok: false, skipped: 'no settings' };
  if (s.mode !== 'free') return { ok: true, skipped: 'mode is sale' };

  const [{ count: stok }, { count: klaim }] = await Promise.all([
    sb().from('am_accounts').select('*', { count: 'exact', head: true }).is('sent_to_chat_id', null),
    sb().from('free_daily_claims').select('*', { count: 'exact', head: true }).eq('usage_date', todayJakarta()),
  ]);
  const sisaSlot = Math.max(0, s.free_daily_limit - (klaim ?? 0));
  const teks =
    `🤖 <b>Bot ONLINE — Mode FREE aktif</b>\n\n` +
    `📦 Stok akun tersedia: <b>${stok ?? 0}</b>\n` +
    `🎁 Slot free hari ini: <b>${sisaSlot}/${s.free_daily_limit}</b> tersisa\n\n` +
    `Cara klaim:\n` +
    `1. Follow channel ini ✅\n` +
    `2. Buka bot dan ketik /free\n` +
    `3. Bot kirim kode → balas kodenya → dapat ${s.free_accounts_min}-${s.free_accounts_max} akun\n\n` +
    `➡️ Chat bot: @byjepri_bot\n\n` +
    `⏰ Reset kuota tiap jam 00:00 WIB.`;
  await tg('sendMessage', { chat_id: s.free_channel, text: teks, parse_mode: 'HTML' });
  await sb()
    .from('bot_settings')
    .update({
      last_online_date: todayJakarta(),
      last_limit_full_date: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1);
  return { ok: true, sent: true };
}

export const Route = createFileRoute('/api/public/telegram/announce')({
  server: {
    handlers: {
      POST: async () => {
        const result = await runAnnounce();
        return Response.json(result);
      },
      GET: async () => {
        const result = await runAnnounce();
        return Response.json(result);
      },
    },
  },
});
