import { createFileRoute } from '@tanstack/react-router';
import { createClient } from '@supabase/supabase-js';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/telegram';

let _sb: any = null;
function sb(): any {
  if (!_sb) {
    _sb = createClient(process.env.TELEFRIEND_SUPABASE_URL!, process.env.TELEFRIEND_SUPABASE_SERVICE_ROLE_KEY!, {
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

// Laporan harian ke owner: siapa saja yang terima akun mode free kemarin (WIB)
async function sendDailyReport(): Promise<void> {
  const OWNER_IDS = [6366171269];
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const jkt = new Date(yesterday.getTime() + (7 * 60 - yesterday.getTimezoneOffset()) * 60000);
  const yDate = jkt.toISOString().slice(0, 10);
  const yLabel = jkt.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const { data: claims } = await sb()
    .from('free_daily_claims')
    .select('user_id, username, accounts_given, claimed_at')
    .eq('usage_date', yDate)
    .order('claimed_at', { ascending: true });

  const rows = (claims ?? []) as Array<{ user_id: number; username: string | null; accounts_given: number; claimed_at: string }>;
  const totalAkun = rows.reduce((a, r) => a + (r.accounts_given ?? 0), 0);

  const list = rows
    .map((r, i) => {
      const t = new Date(r.claimed_at).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false });
      return `${i + 1}. ${r.username ? '@' + r.username : `<code>${r.user_id}</code>`} — <b>${r.accounts_given}</b> akun — ${t} WIB`;
    })
    .join('\n');

  const teks =
    `📊 <b>Laporan Harian — Mode FREE</b>\n📅 ${yLabel}\n\n` +
    `👥 Penerima: <b>${rows.length}</b> orang\n🎁 Akun dibagikan: <b>${totalAkun}</b>\n\n` +
    (rows.length ? list : '(Tidak ada yang klaim kemarin)');

  for (const oid of OWNER_IDS) {
    await tg('sendMessage', { chat_id: oid, text: teks, parse_mode: 'HTML' }).catch(() => {});
  }
}

// Backup harian: file .txt sisa akun AM ke owner
async function sendBackup(): Promise<void> {
  const OWNER_IDS = [6366171269];
  const { data, error } = await sb()
    .from('am_accounts')
    .select('email, login_url')
    .is('sent_to_chat_id', null)
    .order('id', { ascending: true });
  if (error) throw new Error(`Gagal mengambil data backup: ${error.message}`);
  const rows = (data ?? []) as Array<{ email: string; login_url: string }>;
  const stamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', hour12: false });
  const body =
    `BACKUP AKUN AM - ${stamp} WIB\nSisa stok: ${rows.length}\n\n` +
    rows.map((r, i) => `${i + 1}. ${r.email}\n${r.login_url}`).join('\n\n');
  for (const oid of OWNER_IDS) {
    const fd = new FormData();
    fd.append('chat_id', String(oid));
    fd.append('caption', `💾 Backup harian akun AM\n📦 Sisa stok: ${rows.length}\n⏱ ${stamp} WIB`);
    fd.append('document', new Blob([body], { type: 'text/plain' }), `backup-akun-am-${todayJakarta()}.txt`);
    const response = await fetch(`${GATEWAY_URL}/sendDocument`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.LOVABLE_API_KEY}`,
        'X-Connection-Api-Key': process.env.TELEGRAM_API_KEY!,
      },
      body: fd,
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) {
      throw new Error(`Telegram gagal mengirim backup ke owner ${oid}: ${result?.description ?? response.statusText}`);
    }
  }
}

function jakartaDateKey(value: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(value);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

async function sendSellerRenewalReminders(): Promise<void> {
  const { data: sellers, error } = await sb()
    .from('bot_sellers')
    .select('user_id, username, expires_at, reminder_5_sent_at, reminder_3_sent_at')
    .not('expires_at', 'is', null)
    .gt('expires_at', new Date().toISOString());
  if (error) throw error;

  const today = jakartaDateKey(new Date());
  const todayUtc = new Date(today + 'T00:00:00Z').getTime();
  for (const seller of (sellers ?? []) as Array<{
    user_id: number; username: string | null; expires_at: string;
    reminder_5_sent_at: string | null; reminder_3_sent_at: string | null;
  }>) {
    const expiryKey = jakartaDateKey(new Date(seller.expires_at));
    const daysLeft = Math.round((new Date(expiryKey + 'T00:00:00Z').getTime() - todayUtc) / 86400000);
    if (daysLeft !== 5 && daysLeft !== 3) continue;
    const column = daysLeft === 5 ? 'reminder_5_sent_at' : 'reminder_3_sent_at';
    if (seller[column]) continue;

    const expiryLabel = new Date(seller.expires_at).toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta', dateStyle: 'long', timeStyle: 'short',
    }) + ' WIB';
    const text =
      `⏳ <b>MASA AKTIF RESELLER TERSISA ${daysLeft} HARI</b>\\n\\n` +
      `Halo ${seller.username ? '@' + seller.username : 'Reseller'}!\\n` +
      `Masa aktif reseller kamu akan berakhir pada:\\n<b>${expiryLabel}</b>\\n\\n` +
      'Mau lanjut menjadi reseller? Tekan tombol di bawah untuk mengirim permintaan perpanjangan ke owner.';
    const sent = await tg('sendMessage', {
      chat_id: seller.user_id,
      text,
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: [[{ text: '🔁 Minta Perpanjangan', callback_data: 'renew_seller_request' }]] },
    });
    if (sent?.ok) {
      await sb().from('bot_sellers').update({ [column]: new Date().toISOString() }).eq('user_id', seller.user_id);
    } else {
      console.error('Seller renewal reminder failed:', seller.user_id, sent?.description ?? sent);
    }
  }
}


async function runAnnounce(): Promise<{ ok: boolean; skipped?: string; sent?: boolean; edited?: boolean }> {
  const { data: s } = await sb().from('bot_settings').select('*').eq('id', 1).maybeSingle();
  await sendSellerRenewalReminders().catch((error) => console.error('Seller renewal reminders failed:', error));
  if (!s) return { ok: false, skipped: 'no settings' };

  // Laporan harian + backup akun dikirim tiap 00:00 WIB apa pun modenya
  await sendDailyReport().catch((error) => console.error('Daily report failed:', error));
  await sendBackup();

  if (s.mode !== 'free') return { ok: true, skipped: 'mode is sale' };

  const today = todayJakarta();

  const [{ count: stok }, { count: klaim }] = await Promise.all([
    sb().from('am_accounts').select('*', { count: 'exact', head: true }).is('sent_to_chat_id', null),
    sb().from('free_daily_claims').select('*', { count: 'exact', head: true }).eq('usage_date', today),
  ]);
  const sisaSlot = Math.max(0, s.free_daily_limit - (klaim ?? 0));
  const habis = sisaSlot === 0;
  const head = habis
    ? '🚫 <b>Kuota FREE hari ini SUDAH HABIS</b>'
    : '🟢 <b>Bot ONLINE — Mode FREE aktif</b>';
  const body = habis
    ? `Semua ${s.free_daily_limit} slot untuk hari ini sudah terpakai.\nSilakan coba lagi besok jam <b>00:00 WIB</b>. 🙏`
    : `📦 Stok akun tersedia: <b>${stok ?? 0}</b>\n🎁 Slot free hari ini: <b>${sisaSlot}/${s.free_daily_limit}</b> tersisa\n\nCara klaim:\n1. Follow channel ini ✅\n2. Buka bot dan ketik /free\n3. Bot kirim kode → balas kodenya → dapat ${s.free_accounts_min}-${s.free_accounts_max} akun\n\n➡️ Chat bot: @byjepri_bot\n\n⏰ Reset kuota tiap jam 00:00 WIB.`;
  const stamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', hour12: false });
  const teks = `${head}\n\n${body}\n\n<i>⏱ Update: ${stamp} WIB</i>`;
  const markup = { inline_keyboard: [[{ text: '🔄 Refresh', callback_data: 'refresh_announce' }]] };


  let edited = false;
  if (s.last_channel_message_id) {
    const r = await tg('editMessageText', {

      chat_id: s.free_channel,
      message_id: s.last_channel_message_id,
      text: teks,
      parse_mode: 'HTML',
      reply_markup: markup,
    });
    if (r?.ok || (r?.description && /message is not modified/i.test(r.description))) {
      edited = true;
      await sb().from('bot_settings').update({
        last_online_date: today,
        last_limit_full_date: null,
        updated_at: new Date().toISOString(),
      }).eq('id', 1);
      return { ok: true, edited: true };
    }
  }

  const sent = await tg('sendMessage', {
    chat_id: s.free_channel,
    text: teks,
    parse_mode: 'HTML',
    reply_markup: markup,
  });
  const mid = sent?.result?.message_id ?? null;
  await sb().from('bot_settings').update({
    last_online_date: today,
    last_limit_full_date: null,
    last_channel_message_id: mid,
    updated_at: new Date().toISOString(),
  }).eq('id', 1);
  return { ok: true, sent: true };
}

export const Route = createFileRoute('/api/public/telegram/announce')({
  server: {
    handlers: {
      POST: async () => {
        try {
          const result = await runAnnounce();
          return Response.json(result, { status: result.ok ? 200 : 500 });
        } catch (error) {
          console.error('Daily Telegram announce/backup failed:', error);
          return Response.json({ ok: false, error: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
        }
      },
      GET: async () => {
        try {
          const result = await runAnnounce();
          return Response.json(result, { status: result.ok ? 200 : 500 });
        } catch (error) {
          console.error('Daily Telegram announce/backup failed:', error);
          return Response.json({ ok: false, error: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
        }
      },
    },
  },
});
