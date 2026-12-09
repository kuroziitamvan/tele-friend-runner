import { createFileRoute } from '@tanstack/react-router';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { createHash, timingSafeEqual } from 'crypto';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/telegram';

function deriveSecret(apiKey: string): string {
  return createHash('sha256').update(`telegram-webhook:${apiKey}`).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && timingSafeEqual(A, B);
}

function sb(): any {
  return supabaseAdmin;
}



// Navigasi menu: hapus pesan sebelumnya lalu kirim pesan baru.
// Hanya dipakai untuk balasan pertama callback; hasil tambahan tetap dikirim normal.
let _editTarget: { chat_id: number; message_id: number; back: boolean } | null = null;

async function tg(method: string, body: unknown) {
  const bb = body as Record<string, any>;
  const target = _editTarget;
  if (target && method === 'sendMessage' && bb?.chat_id === target.chat_id) {
    _editTarget = null;
    const existing = (bb.reply_markup?.inline_keyboard as any[][] | undefined) ?? [];
    const home = { text: '🏠 Back to Home', callback_data: 'cmd:/start' };
    const hasHome = existing.some(row => row.some(btn => btn.callback_data === home.callback_data));
    const reply_markup = { inline_keyboard: target.back && !hasHome ? [...existing, [home]] : existing };
    await rawTg('deleteMessage', { chat_id: target.chat_id, message_id: target.message_id }).catch(() => {});
    return rawTg('sendMessage', { ...bb, reply_markup });
  }
  return rawTg(method, body);
}

async function rawTg(method: string, body: unknown) {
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
  if (!res.ok) console.error(`Telegram ${method} failed [${res.status}]:`, text);
  try {
    return JSON.parse(text);
  } catch {
    return { ok: false, raw: text };
  }
}

async function sendMessage(chatId: number, text: string, extra: Record<string, unknown> = {}) {
  return tg('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', ...extra });
}

async function sendPhoto(chatId: number, photo: string, caption: string, extra: Record<string, unknown> = {}) {
  return tg('sendPhoto', { chat_id: chatId, photo, caption, parse_mode: 'HTML', ...extra });
}


// Owner utama di-hardcode di kode (tidak tergantung database)
const OWNER_IDS: number[] = [6366171269];
const USER_COMMANDS = [
  { command: 'start', description: 'Buka menu utama bot' },
  { command: 'free', description: 'Klaim akun gratis' },
  { command: 'preset', description: 'Cari preset dari link TikTok' },
  { command: 'cara', description: 'Cara menggunakan akun' },
];
const SELLER_COMMANDS = [
  ...USER_COMMANDS,
  { command: 'akun', description: 'Ambil akun reseller' },
];
const OWNER_COMMANDS = [
  ...USER_COMMANDS,
  { command: 'akun', description: 'Ambil akun reseller' },
  { command: 'listfitur', description: 'Lihat daftar fitur owner' },
  { command: 'mode', description: 'Atur mode bot' },
  { command: 'setfree', description: 'Atur pengaturan mode free' },
  { command: 'setcara', description: 'Ubah panduan penggunaan' },
  { command: 'histfree', description: 'Lihat histori klaim free' },
  { command: 'addakun', description: 'Tambah stok akun' },
  { command: 'listakun', description: 'Lihat stok akun' },
  { command: 'cek', description: 'Cek email akun' },
  { command: 'backup', description: 'Kirim backup stok akun' },
  { command: 'addseller', description: 'Tambah reseller' },
  { command: 'removeseller', description: 'Hapus reseller' },
  { command: 'listseller', description: 'Lihat daftar reseller' },
  { command: 'kirimakun', description: 'Kirim akun ke pengguna' },
];

async function syncTelegramCommands(userId: number, owner: boolean, seller: boolean): Promise<void> {
  const commands = owner ? OWNER_COMMANDS : seller ? SELLER_COMMANDS : USER_COMMANDS;
  const result = await rawTg('setMyCommands', {
    commands,
    scope: { type: 'chat', chat_id: userId },
    language_code: 'id',
  });
  if (!result?.ok) {
    console.error('Telegram command menu update failed:', result?.description ?? result);
  }
}


async function isOwner(userId: number): Promise<boolean> {
  if (OWNER_IDS.includes(userId)) return true;
  const { data } = await sb().from('bot_owners').select('user_id').eq('user_id', userId).maybeSingle();
  return !!data;
}
async function isSeller(userId: number): Promise<boolean> {
  const { data } = await sb().from('bot_sellers').select('user_id, expires_at').eq('user_id', userId).maybeSingle();
  return !!data && (!data.expires_at || new Date(data.expires_at).getTime() > Date.now());
}
function addSellerDuration(from: Date, amount: number, unit: 'day' | 'month' | 'year'): Date {
  const result = new Date(from);
  if (unit === 'day') result.setDate(result.getDate() + amount);
  else if (unit === 'month') result.setMonth(result.getMonth() + amount);
  else result.setFullYear(result.getFullYear() + amount);
  return result;
}
function parseSellerDuration(input: string): Date | null {
  const m = input.trim().toLowerCase().match(/^(\d{1,3})\s*(hari|day|days|bulan|bln|month|months|tahun|thn|year|years)$/);
  if (!m) return null;
  const amount = Number(m[1]);
  if (amount < 1 || amount > 120) return null;
  const unit = /^(hari|day|days)$/.test(m[2]) ? 'day' : /^(tahun|thn|year|years)$/.test(m[2]) ? 'year' : 'month';
  return addSellerDuration(new Date(), amount, unit);
}
function formatSellerExpiry(date: Date): string {
  return date.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'long', timeStyle: 'short' }) + ' WIB';
}

const SELLER_DAILY_LIMIT = 10;

function todayJakarta(): string {
  // YYYY-MM-DD in Asia/Jakarta
  const now = new Date();
  const jkt = new Date(now.getTime() + (7 * 60 - now.getTimezoneOffset()) * 60000);
  return jkt.toISOString().slice(0, 10);
}

async function getSellerUsedToday(sellerId: number): Promise<number> {
  const { data } = await sb()
    .from('seller_daily_usage')
    .select('count')
    .eq('seller_id', sellerId)
    .eq('usage_date', todayJakarta())
    .maybeSingle();
  return (data?.count as number | undefined) ?? 0;
}

async function addSellerUsage(sellerId: number, add: number): Promise<void> {
  if (add <= 0) return;
  const date = todayJakarta();
  const current = await getSellerUsedToday(sellerId);
  await sb()
    .from('seller_daily_usage')
    .upsert(
      { seller_id: sellerId, usage_date: date, count: current + add, updated_at: new Date().toISOString() },
      { onConflict: 'seller_id,usage_date' },
    );
}

async function reportAbuseToOwners(entry: {
  seller_id: number;
  seller_username: string | null;
  attempted: number;
  already_used: number;
  command: string;
}) {
  await sb().from('seller_abuse_log').insert({
    seller_id: entry.seller_id,
    seller_username: entry.seller_username,
    attempted: entry.attempted,
    already_used: entry.already_used,
    limit_per_day: SELLER_DAILY_LIMIT,
    command: entry.command,
  });
  const { data: owners } = await sb().from('bot_owners').select('user_id');
  const teks =
    `🚨 <b>Seller Melewati Limit</b>\n\n` +
    `Seller: ${entry.seller_username ? '@' + entry.seller_username : ''} <code>${entry.seller_id}</code>\n` +
    `Command: <code>${entry.command}</code>\n` +
    `Diminta: <b>${entry.attempted}</b>\n` +
    `Terpakai hari ini: <b>${entry.already_used}/${SELLER_DAILY_LIMIT}</b>\n` +
    `Waktu: ${new Date().toISOString()}`;
  const ids = new Set<number>([
    ...OWNER_IDS,
    ...((owners ?? []) as Array<{ user_id: number }>).map((o) => Number(o.user_id)),
  ]);
  for (const id of ids) {
    await sendMessage(id, teks).catch(() => {});
  }
}

function stripCommand(text: string): string {
  return text.replace(/^\/\S+\s*/, '').trim();
}

let broadcastInProgress = false;

async function broadcastToUsers(ownerChatId: number, message: string, sourceMessageId?: number): Promise<void> {
  if (broadcastInProgress) {
    await sendMessage(ownerChatId, '⏳ Broadcast lain masih berjalan. Tunggu sampai selesai.');
    return;
  }

  broadcastInProgress = true;
  try {
    let offset = 0;
    let total = 0;
    let sent = 0;
    let failed = 0;
    const pageSize = 500;

    while (true) {
      const { data, error } = await sb()
        .from('bot_users')
        .select('chat_id')
        .gt('chat_id', 0)
        .order('chat_id', { ascending: true })
        .range(offset, offset + pageSize - 1);

      if (error) {
        await sendMessage(ownerChatId, '❌ Gagal mengambil daftar penerima broadcast dari database.');
        console.error('Broadcast recipient lookup failed:', error.message);
        return;
      }

      const recipients = (data ?? []) as Array<{ chat_id: number }>;
      total += recipients.filter((row) => Number(row.chat_id) !== ownerChatId).length;

      for (const recipient of recipients) {
        const targetId = Number(recipient.chat_id);
        if (!Number.isSafeInteger(targetId) || targetId <= 0 || targetId === ownerChatId) continue;

        try {
          const result = sourceMessageId
            ? await rawTg('copyMessage', { chat_id: targetId, from_chat_id: ownerChatId, message_id: sourceMessageId })
            : await rawTg('sendMessage', { chat_id: targetId, text: '📢 Pesan dari owner:\n\n' + message });
          if (result?.ok === true) sent += 1;
          else failed += 1;

          const retryAfter = Number(result?.parameters?.retry_after);
          if (retryAfter > 0) await new Promise((resolve) => setTimeout(resolve, Math.min(retryAfter, 30) * 1000));
        } catch {
          failed += 1;
        }

        await new Promise((resolve) => setTimeout(resolve, 50));
      }

      if (recipients.length < pageSize) break;
      offset += pageSize;
    }

    await sendMessage(ownerChatId, '✅ <b>Broadcast selesai</b>\n\n👥 Total penerima: <b>' + total + '</b>\n📨 Berhasil: <b>' + sent + '</b>\n❌ Gagal: <b>' + failed + '</b>');
  } finally {
    broadcastInProgress = false;
  }
}
// ===== Cari preset AM di komentar TikTok =====
async function resolveTiktokId(link: string): Promise<string | null> {
  const direct = link.match(/\/video\/(\d{8,})/) ?? link.match(/[?&]item_id=(\d{8,})/);
  if (direct) return direct[1];
  try {
    const r = await fetch(link, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0' } });
    const m = r.url.match(/\/video\/(\d{8,})/);
    if (m) return m[1];
    const html = await r.text();
    return html.match(/\/video\/(\d{8,})/)?.[1] ?? null;
  } catch {
    return null;
  }
}

async function fetchTiktokComments(id: string): Promise<string[]> {
  const out: string[] = [];
  // Sumber 1: API web TikTok
  let cursor = 0;
  for (let i = 0; i < 8; i++) {
    try {
      const r = await fetch(`https://www.tiktok.com/api/comment/list/?aid=1988&aweme_id=${id}&count=50&cursor=${cursor}`, {
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.tiktok.com/' },
      });
      const j: any = await r.json();
      const cs = (j?.comments ?? []) as any[];
      for (const c of cs) {
        if (c?.text) out.push(c.text);
        for (const rc of c?.reply_comment ?? []) if (rc?.text) out.push(rc.text);
      }
      if (!j?.has_more || cs.length === 0) break;
      cursor = j.cursor;
    } catch { break; }
  }
  if (out.length) return out;
  // Sumber 2 (cadangan): tikwm
  cursor = 0;
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(`https://www.tikwm.com/api/comment/list?url=${encodeURIComponent(`https://www.tiktok.com/@x/video/${id}`)}&count=50&cursor=${cursor}`);
      const j: any = await r.json();
      const cs = (j?.data?.comments ?? []) as any[];
      for (const c of cs) if (c?.text) out.push(c.text);
      if (!j?.data?.hasMore || cs.length === 0) break;
      cursor = j.data.cursor;
      await new Promise((res) => setTimeout(res, 1100));
    } catch { break; }
  }
  return out;
}

function extractPresets(texts: string[]): { am: string[]; xml: string[] } {
  const am = new Set<string>();
  const xml = new Set<string>();
  for (const t of texts) {
    for (const u of t.match(/https?:\/\/[^\s<>"']+/gi) ?? []) {
      const clean = u.replace(/[).,!]+$/, '');
      if (/alightcreative\.com\/am/i.test(clean)) am.add(clean);
    }
  }
  return { am: [...am], xml: [...xml] };
}

async function runPreset(chatId: number, link: string): Promise<void> {
  if (!/tiktok\.com/i.test(link)) {
    await tg('sendMessage', { chat_id: chatId, parse_mode: 'HTML', text: '⚠️ Kirim link video TikTok.\nContoh: <code>/preset https://vt.tiktok.com/xxxx</code>' });
    return;
  }
  const id = await resolveTiktokId(link);
  if (!id) {
    await tg('sendMessage', { chat_id: chatId, text: '⚠️ Link video TikTok tidak valid / tidak bisa dibuka.' });
    return;
  }
  const found = extractPresets(await fetchTiktokComments(id));
  const total = found.am.length;
  if (total === 0) {
    await tg('sendMessage', { chat_id: chatId, parse_mode: 'HTML', text: '🔍 <b>Preset tidak ditemukan</b>\nTidak ada link alightcreative.com/am di komentar video ini.' });
    return;
  }
  const items = [
    ...found.am.slice(0, 10).map((u) => ({ u, kind: 'am' as const })),
  ];
  const lines = items.map((it, i) => `${i + 1}. 🎬 Preset AM\n<code>${it.u}</code>`).join('\n\n');
  const keyboard = items.map((it, i) => [
    { text: `📲 ${i + 1}. Buka di AM`, url: it.u, style: 'success' },
    { text: '📋 Copy', copy_text: { text: it.u } },
  ]);
  await tg('sendMessage', {
    chat_id: chatId,
    parse_mode: 'HTML',
    text: `✨ <b>Preset ditemukan!</b>\n🎬 Preset AM: <b>${found.am.length}</b>\n\n<blockquote expandable>${lines}</blockquote>`,
    link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: keyboard },
  });
}

async function checkEmail(email: string): Promise<{ status: string; uptime: number | null }> {
  const [usr, dmn] = email.trim().toLowerCase().split('@');
  if (!usr || !dmn) return { status: 'invalid', uptime: null };
  try {
    const r = await fetch('https://generator.email/uptime.php', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Mozilla/5.0',
        Referer: 'https://generator.email/',
      },
      body: `dmn=${encodeURIComponent(dmn)}&usr=${encodeURIComponent(usr)}`,
    });
    const j = JSON.parse(await r.text());
    return { status: String(j.status ?? 'unknown'), uptime: j.uptime ? Number(j.uptime) : null };
  } catch {
    return { status: 'error', uptime: null };
  }
}

async function runCek(chatId: number, arg: string): Promise<void> {
  let emails: string[];
  if (arg.includes('@')) {
    emails = arg.split(/[\s,]+/).filter((e) => e.includes('@'));
  } else {
    const { data } = await sb()
      .from('am_accounts')
      .select('email')
      .is('sent_to_chat_id', null)
      .order('id', { ascending: true })
      .limit(200);
    emails = ((data ?? []) as Array<{ email: string }>).map((r) => r.email);
  }
  if (emails.length === 0) {
    await tg('sendMessage', { chat_id: chatId, text: '📭 Tidak ada akun untuk dicek.' });
    return;
  }
  await tg('sendMessage', { chat_id: chatId, text: `🔍 Mengecek ${emails.length} email...` });
  const results: Array<{ email: string; status: string; uptime: number | null }> = [];
  for (let i = 0; i < emails.length; i += 10) {
    const part = await Promise.all(emails.slice(i, i + 10).map(async (e) => ({ email: e, ...(await checkEmail(e)) })));
    results.push(...part);
  }
  const good = results.filter((r) => r.status === 'good');
  const bad = results.filter((r) => r.status !== 'good');
  // Email yang pasti mati (status 'bad') langsung dibuang dari stok (yang belum terkirim)
  const dead = results.filter((r) => r.status === 'bad').map((r) => r.email);
  let removed = 0;
  if (dead.length) {
    const { data: del } = await sb()
      .from('am_accounts')
      .delete()
      .in('email', dead)
      .is('sent_to_chat_id', null)
      .select('id');
    removed = (del ?? []).length;
  }
  const lines = results.map((r) =>
    r.status === 'good'
      ? `✅ <code>${r.email}</code> — aktif (uptime ${r.uptime ?? '?'} hari)`
      : r.status === 'bad'
        ? `❌ <code>${r.email}</code> — tidak aktif / tidak bisa terima pesan`
        : `⚠️ <code>${r.email}</code> — gagal dicek`,
  );
  const head = `📧 <b>Hasil Cek Email AM</b>\n✅ Aktif: <b>${good.length}</b>\n❌ Mati/gagal: <b>${bad.length}</b>\n\n`;
  let buf = head;
  for (const l of lines) {
    if (buf.length + l.length > 3800) {
      await tg('sendMessage', { chat_id: chatId, text: buf, parse_mode: 'HTML' });
      buf = '';
    }
    buf += l + '\n';
  }
  if (buf) await tg('sendMessage', { chat_id: chatId, text: buf, parse_mode: 'HTML' });
}

async function sendBackupFile(chatId: number, captionTitle = '💾 Backup akun AM', filename?: string): Promise<void> {
  const { data } = await sb()
    .from('am_accounts')
    .select('email, login_url')
    .is('sent_to_chat_id', null)
    .order('id', { ascending: true });
  const rows = (data ?? []) as Array<{ email: string; login_url: string }>;
  const stamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', hour12: false });
  const body =
    `BACKUP AKUN AM - ${stamp} WIB\nSisa stok: ${rows.length}\n\n` +
    rows.map((r, i) => `${i + 1}. ${r.email}\n${r.login_url}`).join('\n\n');
  const fd = new FormData();
  fd.append('chat_id', String(chatId));
  fd.append('caption', `${captionTitle}\n📦 Sisa stok: ${rows.length}\n⏱ ${stamp} WIB`);
  fd.append('parse_mode', 'HTML');
  fd.append(
    'document',
    new Blob([body], { type: 'text/plain' }),
    filename ?? `backup-akun-am-${new Date().toISOString().slice(0, 10)}.txt`,
  );
  await fetch(`${GATEWAY_URL}/sendDocument`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.LOVABLE_API_KEY}`,
      'X-Connection-Api-Key': process.env.TELEGRAM_API_KEY!,
    },
    body: fd,
  });
}

function parseAccounts(text: string): Array<{ email: string; login_url: string }> {
  const results = new Map<string, string>();
  const linkRe = /(?:https?:\/\/)?(?:www\.)?(?:generator\.email|maildropy\.com)\/\S+/gi;
  const emailRe = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
  const uniq = (arr: string[]) => [...new Set(arr.map((e) => e.toLowerCase()))];
  const toUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u.replace(/^www\./i, '')}`);

  // Pass 1: semua link di teks → email di dalam link langsung dipasangkan dgn link itu
  const usedLinks = new Set<string>();
  for (const raw of text.match(linkRe) ?? []) {
    const cleaned = raw.replace(/[),.;]+$/g, '');
    const url = toUrl(cleaned);
    const inner = uniq([...url.matchAll(emailRe)].map((m) => m[0]));
    for (const e of inner) {
      if (!results.has(e)) results.set(e, url);
    }
    if (inner.length > 0) usedLinks.add(url);
  }

  // Pass 2: per baris — email yang belum punya link
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const links = (line.match(linkRe) ?? [])
      .map((u) => toUrl(u.replace(/[),.;]+$/g, '')));
    const emails = uniq([...line.matchAll(emailRe)].map((m) => m[0]));
    const pending = emails.filter((e) => !results.has(e));
    if (pending.length === 0) continue;

    if (links.length === 0) {
      // Baris tanpa link: hanya kebaca kalau isinya memang daftar email (boleh nomor/bullet), bukan kalimat biasa
      const stripped = line.replace(emailRe, '').replace(/[\d\s.,;:|)\-–—*•]+/g, '');
      if (stripped.length > 0) continue;
      for (const e of pending) results.set(e, `https://maildropy.com/${e}`);
      continue;
    }

    // Email berdiri sendiri di baris yang sama → pasangkan berurutan dengan link yang belum kepakai
    const fresh = links.filter((l) => !usedLinks.has(l));
    let i = 0;
    for (const e of pending) {
      const url = i < fresh.length ? fresh[i++] : `https://maildropy.com/${e}`;
      results.set(e, url);
    }
  }

  return Array.from(results, ([email, login_url]) => ({ email, login_url }));
}

// Simpan akun hasil parsing + balas ringkasan rapi
async function saveAccounts(
  chatId: number,
  parsed: Array<{ email: string; login_url: string }>,
): Promise<void> {
  const { data, error } = await sb()
    .from('am_accounts')
    .upsert(parsed, { onConflict: 'email', ignoreDuplicates: true })
    .select('email, login_url');
  if (error) {
    await sendMessage(chatId, `❌ Gagal simpan: ${error.message}`);
    return;
  }
  const addedRows = (data ?? []) as Array<{ email: string; login_url: string }>;
  const added = addedRows.length;
  const dup = parsed.length - added;
  const { count: sisa } = await sb()
    .from('am_accounts')
    .select('*', { count: 'exact', head: true })
    .is('sent_to_chat_id', null);

  const chunks: string[] = [];
  let buf = '';
  addedRows.forEach((r, i) => {
    const line = `${i + 1}. <code>${r.email}</code>\n   🔗 ${r.login_url}\n`;
    if ((buf + line).length > 3500) {
      chunks.push(buf);
      buf = '';
    }
    buf += line;
  });
  if (buf) chunks.push(buf);

  await sendMessage(
    chatId,
    `✅ <b>Akun tersimpan</b>\n\n` +
      `➕ Baru: <b>${added}</b>\n` +
      (dup > 0 ? `♻️ Duplikat dilewati: <b>${dup}</b>\n` : '') +
      `📦 Sisa stok sekarang: <b>${sisa ?? 0}</b> akun`,
  );
  for (const c of chunks) {
    await sendMessage(chatId, `📋 <b>Daftar akun baru</b>\n\n${c}`);
  }

  // File update rapih (semua akun sisa stok) ke owner tiap ada penambahan/perubahan
  if (added > 0) {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
    for (const oid of [...new Set([...OWNER_IDS, chatId])]) {
      await sendBackupFile(
        oid,
        '📦 <b>Update data akun AM</b>\n✅ Akun baru sudah masuk stok',
        `update-akun-am-${stamp}.txt`,
      ).catch(() => {});
    }
  }
}


async function notifyOwnersAccountDelivery(entry: {
  user_id: number;
  username: string | null;
  accounts: number;
  source: 'FREE' | 'RESELLER';
}): Promise<void> {
  if (entry.accounts <= 0) return;
  const { data: owners } = await sb().from('bot_owners').select('user_id');
  const ids = new Set<number>([
    ...OWNER_IDS,
    ...((owners ?? []) as Array<{ user_id: number }>).map((o) => Number(o.user_id)),
  ]);
  const who = entry.username ? '@' + entry.username : '(tanpa username)';
  const stamp = new Date().toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const message =
    `📥 <b>AKUN ${entry.source} BERHASIL DIAMBIL</b>\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `👤 Pengguna: <b>${who}</b>\n` +
    `🆔 User ID: <code>${entry.user_id}</code>\n` +
    `📦 Jumlah: <b>${entry.accounts} akun</b>\n` +
    `🕒 Waktu: <b>${stamp} WIB</b>\n` +
    `━━━━━━━━━━━━━━━━━━`;
  await Promise.all([...ids].map((id) => sendMessage(id, message).catch((error) => {
    console.error('Gagal mengirim notifikasi pengambilan akun ke owner:', id, error);
  })));
}

async function sendAccountsTo(
  targetChatId: number,
  jumlah: number,
  targetUsername: string | null,
): Promise<{ sukses: number; gagal: number; sisa: number; kirim: number }> {
  const { data: akun } = await sb()
    .from('am_accounts')
    .select('id, email, login_url')
    .is('sent_to_chat_id', null)
    .order('id', { ascending: true })
    .limit(jumlah);

  const list = (akun ?? []) as Array<{ id: number; email: string; login_url: string }>;
  let sukses = 0;
  let gagal = 0;
  const idsSent: number[] = [];

  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    const teks = `🎬 <b>Akun Alight Motion #${i + 1}</b>\n\n📧 Email: <code>${a.email}</code>\n\nKlik tombol di bawah untuk membuka inbox verifikasi.`;
    const res = await sendMessage(targetChatId, teks, {
      reply_markup: { inline_keyboard: [[{ text: '🔗 Verifikasi Akun', url: a.login_url }]] },
    });
    if (res?.ok) {
      sukses++;
      idsSent.push(a.id);
    } else {
      gagal++;
    }
  }

  if (idsSent.length > 0) {
    await sb()
      .from('am_accounts')
      .update({
        sent_to_chat_id: targetChatId,
        sent_to_username: targetUsername,
        sent_at: new Date().toISOString(),
      })
      .in('id', idsSent);
  }

  const { count: sisa } = await sb()
    .from('am_accounts')
    .select('*', { count: 'exact', head: true })
    .is('sent_to_chat_id', null);

  return { sukses, gagal, sisa: sisa ?? 0, kirim: list.length };
}

// Tombol bergaya (Bot API terbaru: style primary/success/danger)
type Btn = { text: string; callback_data?: string; url?: string; style?: 'primary' | 'success' | 'danger' };
const b = (text: string, cmd: string, style?: Btn['style']): Btn => ({ text, callback_data: `cmd:${cmd}`, ...(style ? { style } : {}) });
const ownerBtn: Btn = { text: '💬 Hubungi Owner', url: 'https://t.me/jeperiy' };

function menuOwner() {
  return (
    `╭─── 👑 <b>PANEL OWNER</b> ───╮\n` +
    `<i>Kontrol penuh bot Alight Motion</i>\n\n` +
    `<b>👤 User</b>\n<blockquote expandable>` +
    `/start — daftar ke bot\n/akun (jumlah) — ambil akun\n/free — klaim akun gratis\n/cara — cara pakai akun AM</blockquote>\n` +
    `<b>🛒 Seller & Owner</b>\n<blockquote expandable>` +
    `/kirimakun (jumlah) (@user) — kirim akun ke user lain\n/listfitur — lihat menu ini</blockquote>\n` +
    `<b>⚙️ Pengaturan</b>\n<blockquote expandable>` +
    `/mode online | maintenance — ganti mode\n/setfree channel=@x min=2 max=4 limit=12\n/setcara &lt;teks&gt; — teks cara pakai\n/histfree [today|N|all] — histori klaim free</blockquote>\n` +
    `<b>📦 Stok & Akun</b>\n<blockquote expandable>` +
    `/addakun — tambah akun (teks / file .txt)\n/listakun — cek stok\n/cek [email] — cek email aktif (buang yang mati)\n/backup — file txt sisa akun</blockquote>\n` +
    `<b>🧑‍💼 Seller</b>\n<blockquote expandable>` +
    `/addseller (@user/id)\n/removeseller (@user/id)\n/listseller</blockquote>`
  );
}
function menuOwnerKb() {
  return {
    inline_keyboard: [
      [b('📦 Stok', '/listakun', 'primary'), b('🔍 Cek Email', '/cek', 'success')],
      [b('💾 Backup', '/backup', 'primary'), b('📊 Histori Free', '/histfree today')],
      [b('⚙️ Mode', '/mode'), b('🧑‍💼 Seller', '/listseller')],
      [b('➕ Tambah Akun', '/addakun', 'success')],
    ],
  };
}
function menuSeller() {
  return `🛒 <b>MENU RESELLER</b>\n\nKetik <code>/akun (jumlah)</code> untuk mengambil akun. Maksimal 20 akun per pengambilan, tanpa batas harian.`;
}
function menuSellerKb() {
  return { inline_keyboard: [
    [b('📦 Ambil Akun', '/akun 1', 'success')],
    [{ text: '🗓️ Masa Aktif', callback_data: 'seller_status' }, { text: '🔄 Perpanjang', callback_data: 'renew_seller_request' }],
  ] };
}
function menuUserFree(s: BotSettings) {
  return (
    `╭─── 🎁 <b>MODE ONLINE AKTIF</b> ───╮\n\n` +
    `Klaim <b>${s.free_accounts_min}-${s.free_accounts_max} akun</b> Alight Motion gratis!\n\n` +
    `🎬 Cari preset: <code>/preset (link TikTok)</code>\n\n<blockquote><b>Syarat:</b> follow ${s.free_channel}\n<b>Kuota:</b> ${s.free_daily_limit} orang / hari\n<b>Reset:</b> 00:00 WIB</blockquote>`
  );
}
function menuUserFreeKb(s: BotSettings) {
  return {
    inline_keyboard: [
      [b('🎁 Klaim Gratis', '/free', 'success'), b('🎬 Cari Preset', '/preset', 'primary')],
      [{ text: '📢 Follow Channel', url: `https://t.me/${s.free_channel.replace(/^@/, '')}` }, b('📖 Cara Pakai', '/cara', 'primary')],
    ],
  };
}
function menuUser() {
  return `╭─── 📋 <b>MENU</b> ───╮\n\n<blockquote>/start — daftar ke bot\n/cara — cara pakai akun</blockquote>\nHubungi owner untuk mendapatkan akses akun.`;
}
function menuUserKb() {
  return { inline_keyboard: [[b('📖 Cara Pakai', '/cara', 'primary'), ownerBtn]] };
}


async function resolveTargetUser(arg: string): Promise<{ chat_id: number; username: string | null } | null> {
  const cleaned = arg.replace(/^@/, '').trim();
  if (!cleaned) return null;
  if (/^\d+$/.test(cleaned)) {
    const id = parseInt(cleaned, 10);
    const { data } = await sb().from('bot_users').select('chat_id, username').eq('chat_id', id).maybeSingle();
    return data ? { chat_id: data.chat_id, username: data.username } : null;
  }
  const { data } = await sb().from('bot_users').select('chat_id, username').ilike('username', cleaned).maybeSingle();
  return data ? { chat_id: data.chat_id, username: data.username } : null;
}

// ============ FREE MODE HELPERS ============
type BotSettings = {
  mode: 'free' | 'maintenance';
  free_channel: string;
  free_accounts_min: number;
  free_accounts_max: number;
  free_daily_limit: number;
  free_instructions: string;
  last_online_date: string | null;
  last_limit_full_date: string | null;
  last_channel_message_id: number | null;
};

async function getSettings(): Promise<BotSettings> {
  const { data } = await sb().from('bot_settings').select('*').eq('id', 1).maybeSingle();
  if (data) return { ...(data as BotSettings), mode: (data as any).mode === 'free' ? 'free' : 'maintenance' };
  return {
    mode: 'maintenance', free_channel: '@ampremiumfre',
    free_accounts_min: 2, free_accounts_max: 4, free_daily_limit: 12,
    free_instructions: '',
    last_online_date: null, last_limit_full_date: null,
    last_channel_message_id: null,
  };
}


async function updateSettings(patch: Partial<BotSettings>): Promise<{ error?: string }> {
  const { error } = await sb().from('bot_settings').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 1);
  return { error: error?.message };
}

async function countFreeToday(): Promise<number> {
  const { count } = await sb().from('free_daily_claims').select('*', { count: 'exact', head: true }).eq('usage_date', todayJakarta());
  return count ?? 0;
}

async function userClaimedToday(userId: number): Promise<boolean> {
  const { data } = await sb().from('free_daily_claims').select('user_id').eq('usage_date', todayJakarta()).eq('user_id', userId).maybeSingle();
  return !!data;
}

async function checkMembership(channel: string, userId: number): Promise<'in' | 'out' | 'error'> {
  const res = await tg('getChatMember', { chat_id: channel, user_id: userId });
  if (!res?.ok) return 'error';
  const st = res.result?.status;
  if (st === 'member' || st === 'administrator' || st === 'creator') return 'in';
  return 'out';
}

function randCode(len = 8): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < len; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return s;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function getPendingCode(userId: number): Promise<{ code: string; accounts_to_give: number; expires_at: string } | null> {
  const { data } = await sb()
    .from('free_redeem_codes')
    .select('code, accounts_to_give, expires_at')
    .eq('user_id', userId)
    .is('redeemed_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return data as any ?? null;
}

async function tryRedeem(userId: number, code: string): Promise<{ accounts_to_give: number } | null> {
  const now = new Date().toISOString();
  const { data } = await sb()
    .from('free_redeem_codes')
    .update({ redeemed_at: now })
    .eq('code', code)
    .eq('user_id', userId)
    .is('redeemed_at', null)
    .gt('expires_at', now)
    .select('accounts_to_give')
    .maybeSingle();
  return data as any ?? null;
}
// ============ /FREE MODE HELPERS ============


async function stockCount(): Promise<number> {
  const { count } = await sb()
    .from('am_accounts')
    .select('*', { count: 'exact', head: true })
    .is('sent_to_chat_id', null);
  return count ?? 0;
}

// module-level flag; true once this worker instance has announced.
// Fresh instance (cold start / redeploy / restart) resets it → announce again.
let _coldStartAnnounced = false;

async function renderAnnounce(
  settings: BotSettings,
  header?: string,
): Promise<{ text: string; markup: any }> {
  const [stok, klaim] = await Promise.all([stockCount(), countFreeToday()]);
  const sisaSlot = Math.max(0, settings.free_daily_limit - klaim);
  const habis = settings.mode === 'free' && sisaSlot === 0;
  const auto = settings.mode !== 'free'
    ? '🛠️ <b>Bot dalam MODE MAINTENANCE</b>'
    : habis
      ? '🚫 <b>Kuota FREE hari ini SUDAH HABIS</b>'
      : '🟢 <b>Bot ONLINE — Mode ONLINE aktif</b>';
  const head = header ?? auto;
  const body = settings.mode !== 'free'
    ? `Bot sedang dalam pemeliharaan. Fitur klaim akun sementara tidak tersedia.`
    : habis
      ? `Semua ${settings.free_daily_limit} slot untuk hari ini sudah terpakai.\nSilakan coba lagi besok jam <b>00:00 WIB</b>. 🙏\n\nTetap follow channel biar dapat notif saat bot restock. ✨`
      : `📦 Stok akun tersedia: <b>${stok}</b>\n🎁 Slot free hari ini: <b>${sisaSlot}/${settings.free_daily_limit}</b> tersisa\n\nCara klaim:\n1. Follow channel ini ✅\n2. Buka bot dan ketik /free\n3. Bot kirim kode → balas kodenya → dapat ${settings.free_accounts_min}-${settings.free_accounts_max} akun\n\n➡️ Chat bot: @byjepri_bot\n\n⏰ Reset kuota tiap jam 00:00 WIB.`;
  const stamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', hour12: false });
  const text = `${head}\n\n${body}\n\n<i>⏱ Update: ${stamp} WIB</i>`;
  const markup = { inline_keyboard: [[{ text: '🔄 Refresh', callback_data: 'refresh_announce' }]] };
  return { text, markup };
}

async function postOrEditAnnounce(
  settings: BotSettings,
  opts: { header?: string; forceNew?: boolean } = {},
): Promise<void> {
  const { text, markup } = await renderAnnounce(settings, opts.header);
  const chatId = settings.free_channel;
  const today = todayJakarta();

  if (!opts.forceNew && settings.last_channel_message_id) {
    const r = await tg('editMessageText', {
      chat_id: chatId,
      message_id: settings.last_channel_message_id,
      text,
      parse_mode: 'HTML',
      reply_markup: markup,
    });
    if (r?.ok) {
      await sb()
        .from('bot_settings')
        .update({ last_online_date: today, last_limit_full_date: null, updated_at: new Date().toISOString() })
        .eq('id', 1);
      _coldStartAnnounced = true;
      return;
    }
    if (r?.description && /message is not modified/i.test(r.description)) {
      _coldStartAnnounced = true;
      return;
    }
    // fall through: send new
  }
  const sent = await tg('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    reply_markup: markup,
  });
  const mid = sent?.result?.message_id ?? null;
  await sb()
    .from('bot_settings')
    .update({
      last_online_date: today,
      last_limit_full_date: null,
      last_channel_message_id: mid,
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1);
  _coldStartAnnounced = true;
}

export async function announceOnline(
  settings: BotSettings,
  opts: { reason?: 'daily' | 'restart' | 'mode' | 'limit'; header?: string } = {},
): Promise<void> {
  if (settings.mode !== 'free') return;
  const header =
    opts.header ??
    (opts.reason === 'restart'
      ? '🔄 <b>Bot dinyalakan ulang — Mode FREE aktif</b>'
      : opts.reason === 'mode'
        ? '🟢 <b>Mode ONLINE baru saja DIAKTIFKAN</b>'
        : opts.reason === 'limit'
          ? '➕ <b>Kuota FREE ditambah oleh owner</b>'
          : '🟢 <b>Bot ONLINE — Mode FREE aktif</b>');
  await postOrEditAnnounce(settings, { header });
}

async function announceOnlineIfNewDay(settings: BotSettings): Promise<void> {
  if (settings.mode !== 'free') return;
  const today = todayJakarta();
  if (!_coldStartAnnounced && settings.last_online_date !== today) {
    const { data: won } = await sb()
      .from('bot_settings')
      .update({ last_online_date: today, updated_at: new Date().toISOString() })
      .eq('id', 1)
      .neq('last_online_date', today)
      .select('id')
      .maybeSingle();
    if (won) {
      const s2 = await getSettings();
      await announceOnline(s2, { reason: 'daily' });
      return;
    }
  }
  _coldStartAnnounced = true;
}


async function announceLimitFullIfNeeded(settings: BotSettings): Promise<void> {
  if (settings.mode !== 'free') return;
  const today = todayJakarta();
  if (settings.last_limit_full_date === today) return;
  const klaim = await countFreeToday();
  if (klaim < settings.free_daily_limit) return;
  const { data: won } = await sb()
    .from('bot_settings')
    .update({ last_limit_full_date: today, updated_at: new Date().toISOString() })
    .eq('id', 1)
    .neq('last_limit_full_date', today)
    .select('id')
    .maybeSingle();
  if (!won) return;
  const s2 = await getSettings();
  await postOrEditAnnounce(s2, { header: '🚫 <b>Kuota FREE hari ini SUDAH HABIS</b>' });
}



async function handleUpdate(update: any) {

  // Callback queries (inline button clicks) — Refresh button on channel post
  if (update.callback_query) {
    const cq = update.callback_query;
    const data = (cq.data as string | undefined) ?? '';
    // Tombol menu → jalankan perintah seolah user mengetik
    if (data.startsWith('cmd:') && cq.message?.chat?.id) {
      await tg('answerCallbackQuery', { callback_query_id: cq.id });
      const command = data.slice(4);
      // /start mengirim photo, jadi hapus dulu sebelum membuat home baru.
      if (command === '/start') {
        await rawTg('deleteMessage', { chat_id: cq.message.chat.id, message_id: cq.message.message_id }).catch(() => {});
        await handleUpdate({ message: { chat: cq.message.chat, from: cq.from, text: command, fromMenu: true } });
      } else {
        _editTarget = { chat_id: cq.message.chat.id, message_id: cq.message.message_id, back: true };
        try {
          await handleUpdate({ message: { chat: cq.message.chat, from: cq.from, text: command, fromMenu: true } });
        } finally {
          _editTarget = null;
        }
      }
      return;
    }
    if (data === 'seller_status' && cq.message?.chat?.id) {
      const sellerId = Number(cq.from?.id);
      const { data: sellerRow } = await sb().from('bot_sellers').select('user_id, expires_at').eq('user_id', sellerId).maybeSingle();
      if (!sellerRow) {
        await tg('answerCallbackQuery', { callback_query_id: cq.id, text: 'Data reseller tidak ditemukan.', show_alert: true });
        return;
      }
      const expired = !!sellerRow.expires_at && new Date(sellerRow.expires_at).getTime() <= Date.now();
      const expiryText = sellerRow.expires_at ? formatSellerExpiry(new Date(sellerRow.expires_at)) : 'Tanpa batas waktu';
      await tg('answerCallbackQuery', { callback_query_id: cq.id, text: expired ? 'Masa aktif sudah berakhir.' : 'Masa aktif reseller masih tersedia.' });
      await sendMessage(cq.message.chat.id, `🗓️ <b>MASA AKTIF RESELLER</b>\n\nStatus: <b>${expired ? 'Berakhir' : 'Aktif'}</b>\nBerakhir: <b>${expiryText}</b>`);
      return;
    }
    if (data === 'renew_seller_request' && cq.message?.chat?.id) {
      const sellerId = Number(cq.from?.id);
      const { data: sellerRow } = await sb().from('bot_sellers').select('user_id, username, expires_at').eq('user_id', sellerId).maybeSingle();
      if (!sellerRow || (sellerRow.expires_at && new Date(sellerRow.expires_at).getTime() <= Date.now())) {
        await tg('answerCallbackQuery', { callback_query_id: cq.id, text: 'Masa aktif reseller sudah berakhir.', show_alert: true });
        return;
      }
      const { data: owners } = await sb().from('bot_owners').select('user_id');
      const ownerIds = new Set<number>([...OWNER_IDS, ...((owners ?? []) as Array<{ user_id: number }>).map((o) => Number(o.user_id))]);
      const expiryText = sellerRow.expires_at ? formatSellerExpiry(new Date(sellerRow.expires_at)) : 'tanpa batas';
      const ownerMessage =
        '🔔 <b>PERMINTAAN PERPANJANGAN RESELLER</b>\\n\\n' +
        `👤 Reseller: ${sellerRow.username ? '@' + sellerRow.username : '(tanpa username)'}\\n` +
        `🆔 User ID: <code>${sellerId}</code>\\n` +
        `📅 Masa aktif saat ini: ${expiryText}\\n\\n` +
        'Reseller meminta owner menghubungi untuk perpanjangan.';
      await Promise.all([...ownerIds].map((id) => sendMessage(id, ownerMessage, {
        reply_markup: { inline_keyboard: [[{ text: '💬 Chat reseller', url: `tg://user?id=${sellerId}` }]] },
      }).catch((error) => console.error('Renewal request owner notification failed:', id, error))));
      await tg('answerCallbackQuery', { callback_query_id: cq.id, text: 'Permintaan perpanjangan sudah dikirim ke owner.' });
      await sendMessage(sellerId, '✅ Permintaan perpanjangan sudah dikirim ke owner. Tunggu owner menghubungi kamu.');
      return;
    }
    if (data === 'check_free_membership' && cq.message?.chat?.id) {
      await tg('answerCallbackQuery', {
        callback_query_id: cq.id,
        text: '🔎 Mengecek keanggotaan channel...',
      });
      await handleUpdate({
        message: {
          chat: cq.message.chat,
          from: cq.from,
          text: '/free',
          fromMenu: true,
        },
      });
      return;
    }
    if (data === 'refresh_announce' && cq.message?.chat?.id && cq.message?.message_id) {
      const s = await getSettings();
      const { text, markup } = await renderAnnounce(s);
      const r = await tg('editMessageText', {
        chat_id: cq.message.chat.id,
        message_id: cq.message.message_id,
        text,
        parse_mode: 'HTML',
        reply_markup: markup,
      });
      // persist message_id so future auto-updates edit this same post
      if (cq.message.chat.id?.toString() === s.free_channel?.toString().replace(/^@/, '') || cq.message.chat.username && ('@' + cq.message.chat.username) === s.free_channel) {
        await sb().from('bot_settings').update({ last_channel_message_id: cq.message.message_id, updated_at: new Date().toISOString() }).eq('id', 1);
      }
      const notModified = r?.description && /message is not modified/i.test(r.description);
      await tg('answerCallbackQuery', {
        callback_query_id: cq.id,
        text: r?.ok ? '✅ Diperbarui' : notModified ? '✅ Sudah terbaru' : '⚠️ Gagal update',
      });
      return;
    }
    await tg('answerCallbackQuery', { callback_query_id: cq.id });
    return;
  }

  const msg = update.message ?? update.edited_message;
  if (!msg || !msg.chat?.id) return;


  const chatId = msg.chat.id as number;
  const from = msg.from ?? {};
  const userId = from.id as number;
  const username = (from.username as string | undefined) ?? null;
  const firstName = (from.first_name as string | undefined) ?? null;
  const text = (msg.text as string | undefined) ?? '';

  // Simpan identitas user agar owner bisa mencari seller lewat @username atau ID.
  await sb().from('bot_users').upsert({
    chat_id: chatId,
    username,
    first_name: firstName,
  }, { onConflict: 'chat_id' });

  const settings = await getSettings();
  await announceOnlineIfNewDay(settings).catch(() => {});
  const owner = await isOwner(userId);
  const seller = owner || (await isSeller(userId));
  // Perbarui menu command untuk chat ini pada setiap interaksi,
  // sehingga perubahan role/menu tidak menunggu user mengetik /start.
  await syncTelegramCommands(userId, owner, seller).catch((error) => {
    console.error('Failed to sync Telegram slash commands:', error);
  });

  if (settings.mode === 'maintenance' && !owner) {
    await sendMessage(chatId, '🛠️ <b>BOT SEDANG MAINTENANCE</b>\\n\\nKami sedang melakukan pemeliharaan sistem. Semua layanan pengambilan akun sementara dihentikan. Silakan coba lagi nanti.\\n\\nTerima kasih atas pengertiannya.');
    return;
  }

  if (owner && msg.reply_to_message?.text?.includes('ADDSELLER_PENDING')) {
    const prompt = String(msg.reply_to_message.text);
    const targetMatch = prompt.match(/User ID:\s*(\d+)/);
    const expiresAt = parseSellerDuration(text);
    if (!targetMatch) { await sendMessage(chatId, '❌ Target tidak terbaca. Ulangi /addseller.'); return; }
    if (!expiresAt) {
      await sendMessage(chatId, '⚠️ Durasi tidak valid. Balas dengan <code>1 bulan</code>, <code>2 bulan</code>, <code>6 bulan</code>, <code>1 tahun</code>, atau <code>30 hari</code>.');
      return;
    }
    const targetId = Number(targetMatch[1]);
    const { data: targetUser } = await sb().from('bot_users').select('username').eq('chat_id', targetId).maybeSingle();
    const { error } = await sb().from('bot_sellers').upsert({
      user_id: targetId, username: targetUser?.username ?? null, added_by: userId,
      added_at: new Date().toISOString(), expires_at: expiresAt.toISOString(),
    }, { onConflict: 'user_id' });
    if (error) { await sendMessage(chatId, `❌ Gagal mengaktifkan reseller: ${error.message}`); return; }
    const expiry = formatSellerExpiry(expiresAt);
    await sendMessage(chatId, `✅ <b>BERHASIL MENAMBAHKAN RESELLER!</b>\n\nTarget: ${targetUser?.username ? '@' + targetUser.username : 'tanpa username'}\nUser ID: <code>${targetId}</code>\nDurasi: <b>${text.trim()}</b>\nStatus: <b>Aktif</b>\nBerakhir: <b>${expiry}</b>`);
    await sendMessage(targetId, `🎉 <b>Selamat! Kamu resmi menjadi Reseller Alight Motion.</b>\n\nDurasi: <b>${text.trim()}</b>\nMasa aktif sampai: <b>${expiry}</b>\n\n<b>Cara mengambil akun:</b>\nKetik <code>/akun 1</code> sampai <code>/akun 20</code>. Kamu bebas mengambil berkali-kali tanpa batas harian selama stok tersedia. Maksimal 20 akun per pengambilan.\n\nKetik /start untuk membuka menu reseller.`).catch(() => {});
    return;
  }

  // ==== Owner kirim FILE (.txt/.csv) berisi akun → auto baca & simpan ====
  if (owner && msg.document) {
    const doc = msg.document as { file_id: string; file_name?: string; file_size?: number };
    if ((doc.file_size ?? 0) > 5_000_000) {
      await tg('sendMessage', { chat_id: chatId, text: '⚠️ File terlalu besar (maks 5MB).' });
      return;
    }
    const info = await tg('getFile', { file_id: doc.file_id });
    const fp = info?.result?.file_path;
    if (!fp) {
      await tg('sendMessage', { chat_id: chatId, text: '⚠️ Gagal ambil file dari Telegram.' });
      return;
    }
    const res = await fetch(`${GATEWAY_URL}/file/${fp}`, {
      headers: {
        Authorization: `Bearer ${process.env.LOVABLE_API_KEY}`,
        'X-Connection-Api-Key': process.env.TELEGRAM_API_KEY!,
      },
    });
    const content = res.ok ? await res.text() : '';
    const parsed = parseAccounts(content);
    if (parsed.length === 0) {
      await tg('sendMessage', { chat_id: chatId, text: '⚠️ Tidak ada akun (email) yang terbaca di file itu.' });
      return;
    }
    await saveAccounts(chatId, parsed);
    return;
  }

  // ==== /cek [email...] → cek email AM masih aktif + uptime ====
  {
    const m = text.trim().match(/^\/cek(?:@\w+)?(?:\s+([\s\S]+))?$/i);
    if (m) {
      if (!owner) {
        await tg('sendMessage', { chat_id: chatId, text: '⛔ Perintah ini khusus owner.' });
        return;
      }
      await runCek(chatId, (m[1] ?? '').trim());
      return;
    }
  }

  // ==== /backup → kirim file txt sisa akun ====
  if (owner && /^\/backup(@\w+)?$/i.test(text.trim())) {
    await sendBackupFile(chatId);
    return;
  }

  // ==== Owner kirim data akun langsung (tanpa command) → auto baca & simpan ====
  if (!text.startsWith('/') && owner) {
    const auto = parseAccounts(text);
    if (auto.length > 0) {
      await saveAccounts(chatId, auto);
      return;
    }
  }

  // ==== Plain-text redeem (mode free, bukan command) ====
  if (!text.startsWith('/')) {
    if (settings.mode !== 'free') return;

    const guess = text.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (guess.length < 6 || guess.length > 16) return;
    const pending = await getPendingCode(userId);
    if (!pending) return; // diam
    if (guess !== pending.code) {
      await sendMessage(chatId, '❌ Kode salah. Kirim ulang kode yang benar.');
      return;
    }
    // double-check global limit sebelum kasih akun
    const totalToday = await countFreeToday();
    if (totalToday >= settings.free_daily_limit) {
      await sendMessage(chatId, `⚠️ Kuota harian sudah penuh (${settings.free_daily_limit} orang). Coba lagi besok.`);
      return;
    }
    if (await userClaimedToday(userId)) {
      await sendMessage(chatId, '⚠️ Kamu sudah klaim hari ini. Coba lagi besok ya.');
      return;
    }
    const redeemed = await tryRedeem(userId, guess);
    if (!redeemed) {
      await sendMessage(chatId, '❌ Kode sudah kedaluwarsa atau sudah dipakai. Ketik /free untuk minta kode baru.');
      return;
    }
    const r = await sendAccountsTo(chatId, redeemed.accounts_to_give, username);
    if (r.kirim === 0) {
      await sendMessage(chatId, '⚠️ Maaf, stok akun sedang habis. Hubungi owner.');
      return;
    }
    await sb().from('free_daily_claims').insert({
      usage_date: todayJakarta(), user_id: userId, username, accounts_given: r.sukses,
    });
    await notifyOwnersAccountDelivery({ user_id: userId, username, accounts: r.sukses, source: 'FREE' });
    await sendMessage(chatId, `✅ Berhasil klaim <b>${r.sukses}</b> akun AM Free!\n\n${settings.free_instructions}`);
    await announceLimitFullIfNeeded(settings).catch(() => {});
    return;
  }

  const cmd = text.split(/\s|@/)[0].toLowerCase();
  if (owner && cmd.startsWith('/')) {
    await sb().from('bot_admin_audit_logs').insert({ owner_id: userId, command: text.slice(0, 500) })
      .then(({ error }: any) => { if (error) console.error('Admin audit log failed:', error.message); })
      .catch((error: unknown) => console.error('Admin audit log failed:', error));
  }

  // ==== Owner-only: /bc <pesan> atau reply pesan dengan /bc ====
  if (cmd === '/bc') {
    if (!owner) {
      await sendMessage(chatId, '⛔ Perintah ini khusus owner.');
      return;
    }
    if (msg.chat.type !== 'private') {
      await sendMessage(chatId, '⚠️ Jalankan /bc melalui chat pribadi bot.');
      return;
    }
    const broadcastText = stripCommand(text);
    const repliedMessageId = Number(msg.reply_to_message?.message_id);
    const hasReply = Number.isSafeInteger(repliedMessageId) && repliedMessageId > 0;
    if (!broadcastText && !hasReply) {
      await sendMessage(chatId, '📢 <b>Broadcast Owner</b>\n\n• <code>/bc isi pesan</code> untuk broadcast teks.\n• Reply pesan apa pun lalu ketik <code>/bc</code> untuk meneruskan salinannya ke semua pengguna.\n\nMendukung teks, foto, video, dokumen, dan media lain yang bisa disalin Telegram.');
      return;
    }
    if (broadcastText.length > 4000) {
      await sendMessage(chatId, '⚠️ Pesan terlalu panjang. Maksimal 4.000 karakter.');
      return;
    }
    await sendMessage(chatId, '⏳ Broadcast dimulai. Hasil pengiriman akan dikirim setelah selesai.');
    await broadcastToUsers(chatId, broadcastText, hasReply ? repliedMessageId : undefined);
    return;
  }

  if (cmd === '/start') {
    // 🚀 Rocket loading animation 1% → 100%, lalu dihapus, lalu tampilkan menu
    const frames: Array<{ pct: number; bar: string }> = [
      { pct: 1,   bar: '▱▱▱▱▱▱▱▱▱▱' },
      { pct: 15,  bar: '▰▱▱▱▱▱▱▱▱▱' },
      { pct: 30,  bar: '▰▰▰▱▱▱▱▱▱▱' },
      { pct: 50,  bar: '▰▰▰▰▰▱▱▱▱▱' },
      { pct: 70,  bar: '▰▰▰▰▰▰▰▱▱▱' },
      { pct: 90,  bar: '▰▰▰▰▰▰▰▰▰▱' },
      { pct: 100, bar: '▰▰▰▰▰▰▰▰▰▰' },
    ];
    const first = frames[0];
    if (!msg.fromMenu) {
    const initial = await sendMessage(
      chatId,
      `🚀 <b>Booting bot...</b>\n<code>${first.bar}</code> ${first.pct}%`,
    );
    const loadingMsgId = initial?.result?.message_id as number | undefined;
    for (let i = 1; i < frames.length; i++) {
      const f = frames[i];
      if (loadingMsgId) {
        await tg('editMessageText', {
          chat_id: chatId,
          message_id: loadingMsgId,
          text: `🚀 <b>Booting bot...</b>\n<code>${f.bar}</code> ${f.pct}%`,
          parse_mode: 'HTML',
        });
      }
      await new Promise((r) => setTimeout(r, 220));
    }
    if (loadingMsgId) {
      await tg('deleteMessage', { chat_id: chatId, message_id: loadingMsgId }).catch(() => {});
    }

    }

    if (seller && !owner) {
      const { data: sellerInfo } = await sb().from('bot_sellers').select('expires_at').eq('user_id', userId).maybeSingle();
      const expiry = sellerInfo?.expires_at ? formatSellerExpiry(new Date(sellerInfo.expires_at)) : 'tanpa batas (seller lama)';
      await sendMessage(chatId, `🛒 <b>MENU RESELLER</b>\n\nMasa aktif sampai: <b>${expiry}</b>\n\nKetik <code>/akun (jumlah)</code> untuk mengambil akun. Maksimal <b>20 akun per pengambilan</b>, tanpa batas harian.`, {
        reply_markup: { inline_keyboard: [[b('📦 Ambil Akun', '/akun 1', 'success')]] },
      });
      return;
    }
    const role = owner ? '👑 Owner' : seller ? '🛒 Seller' : '👤 User';
    let hint;
    if (owner || seller) {
      hint = `\n\nKetik /listfitur untuk melihat perintah yang tersedia.`;
    } else if (settings.mode === 'free') {
      hint = `\n\n🎁 <b>Mode FREE aktif!</b>\nKetik /free untuk klaim ${settings.free_accounts_min}-${settings.free_accounts_max} akun gratis (wajib follow ${settings.free_channel}).`;
    } else {
      hint = `\n\nHubungi owner untuk mendapatkan akses akun.`;
    }
    const caption =
      `👋 <b>Halo ${firstName ?? 'kak'}!</b>\n\n<b>Bot Alight Motion</b> siap.\n\n` +
      `Role: <b>${role}</b>\nUser ID: <code>${userId}</code>\n` +
      `Username: <b>${username ? '@' + username : '(tidak ada — pakai User ID)'}</b>` +
      hint;
    const mainBtns: Btn[][] = owner
      ? [[b('👑 Panel Owner', '/listfitur', 'primary')], [b('📦 Stok', '/listakun'), b('🔍 Cek Email', '/cek', 'success')]]
      : seller
        ? [[b('🛒 Panel Seller', '/listfitur', 'primary')], [b('🎁 Ambil 1 Akun', '/akun 1', 'success')]]
        : settings.mode === 'free'
          ? [[b('🎁 Klaim Akun Gratis', '/free', 'success')], [b('📖 Cara Pakai', '/cara', 'primary'), b('📋 Menu', '/listfitur')]]
          : [[b('📋 Menu', '/listfitur', 'primary'), b('📖 Cara Pakai', '/cara')]];
    const reply_markup = {
      inline_keyboard: [...mainBtns, [{ text: '👑 Owner: @jeperiy', url: 'https://t.me/jeperiy' }]],
    };
    const photoRes = msg.fromMenu ? { ok: false } : await sendPhoto(
      chatId,
      'https://epsteinfiles.zelind4t.workers.dev/uploads/c44891.jpg',
      caption,
      { reply_markup },
    );
    if (!photoRes?.ok) {
      await sendMessage(chatId, caption, { reply_markup });
    }
    return;
  }


  if (cmd === '/preset') {
    if (settings.mode !== 'free' && !owner) {
      await sendMessage(chatId, '❌ Fitur /preset hanya tersedia saat mode <b>FREE</b>.');
      return;
    }
    const link = text.trim().split(/\s+/)[1] ?? '';
    if (!link) {
      await sendMessage(chatId, '🎬 <b>Cari Preset AM</b>\nKirim: <code>/preset (link video TikTok)</code>\nBot akan cari link preset Alight Motion di komentarnya.');
      return;
    }
    await sendMessage(chatId, '🔍 Mencari preset di komentar video...');
    await runPreset(chatId, link);
    return;
  }

  if (cmd === '/cara') {
    await sendMessage(chatId, settings.free_instructions);
    return;
  }

  if (cmd === '/listfitur' || cmd === '/help' || cmd === '/menu') {
    if (owner) { await sendMessage(chatId, menuOwner(), { reply_markup: menuOwnerKb() }); return; }
    if (seller) { await sendMessage(chatId, menuSeller(), { reply_markup: menuSellerKb() }); return; }
    if (settings.mode === 'free') { await sendMessage(chatId, menuUserFree(settings), { reply_markup: menuUserFreeKb(settings) }); return; }
    await sendMessage(chatId, menuUser(), { reply_markup: menuUserKb() });
    return;
  }

  // ==== /free : klaim akun gratis (mode free) ====
  if (cmd === '/free') {
    if (settings.mode !== 'free') {
      await sendMessage(chatId, '❌ Mode <b>FREE</b> sedang non-aktif. Hubungi owner atau tunggu diaktifkan.');
      return;
    }
    // username opsional — kalau kosong, catat pakai user_id saja

    const totalToday = await countFreeToday();
    if (totalToday >= settings.free_daily_limit) {
      await sendMessage(chatId, `⚠️ Kuota harian penuh (${settings.free_daily_limit}/${settings.free_daily_limit} orang). Coba lagi besok jam 00:00 WIB.`);
      return;
    }
    if (await userClaimedToday(userId)) {
      await sendMessage(chatId, '⚠️ Kamu sudah klaim akun hari ini. Coba lagi besok ya.');
      return;
    }
    const membership = await checkMembership(settings.free_channel, userId);
    if (membership === 'error') {
      await sendMessage(chatId, `⚠️ Bot gagal cek keanggotaan channel. Pastikan channel <b>${settings.free_channel}</b> ada dan bot jadi admin di sana.`);
      return;
    }
    if (membership === 'out') {
      const chUser = settings.free_channel.replace(/^@/, '');
      await sendMessage(
        chatId,
        `📢 Syarat: <b>Follow dulu channel ${settings.free_channel}</b>, lalu ketik /free lagi.`,
        {
          reply_markup: {
            inline_keyboard: [[
              { text: `📣 Gabung Channel`, url: `https://t.me/${chUser}` },
            ], [
              { text: '✅ Sudah Join — Cek Sekarang', callback_data: 'check_free_membership' },
            ]],
          },
        },
      );
      return;
    }
    // sudah member — kasih kode
    const existing = await getPendingCode(userId);
    let code: string;
    let jumlah: number;
    if (existing) {
      code = existing.code;
      jumlah = existing.accounts_to_give;
    } else {
      jumlah = randInt(settings.free_accounts_min, settings.free_accounts_max);
      code = randCode(8);
      const { error } = await sb().from('free_redeem_codes').insert({
        code, user_id: userId, username, accounts_to_give: jumlah,
      });
      if (error) {
        await sendMessage(chatId, `❌ Gagal buat kode: ${error.message}`);
        return;
      }
    }
    await sendMessage(
      chatId,
      `🎉 <b>Verifikasi berhasil!</b>\n\nKamu dapat jatah <b>${jumlah} akun</b>.\n\nKirim kode berikut ke chat ini untuk redeem:\n\n<code>${code}</code>\n\n⏱ Kode berlaku 30 menit. Sisa kuota hari ini: <b>${settings.free_daily_limit - totalToday}</b> slot.`,
    );
    return;
  }

  // ==== Owner: /mode ====
  if (cmd === '/mode') {
    if (!owner) return;
    const args = stripCommand(text).split(/\s+/).filter(Boolean);
    if (args.length === 0) {
      await sendMessage(chatId, `⚙️ Mode aktif: <b>${settings.mode === 'free' ? 'ONLINE' : 'MAINTENANCE'}</b>\n\nGanti: <code>/mode online</code> atau <code>/mode maintenance</code>`);
      return;
    }
    const target = args[0].toLowerCase();
    if (target !== 'online' && target !== 'maintenance') {
      await sendMessage(chatId, '⚠️ Mode harus <code>online</code> atau <code>maintenance</code>.');
      return;
    }
    const internalMode = target === 'online' ? 'free' : 'maintenance';
    const { error } = await updateSettings({ mode: internalMode });
    if (error) { await sendMessage(chatId, `❌ ${error}`); return; }
    await sendMessage(chatId, `✅ Mode diubah ke <b>${target.toUpperCase()}</b>.`);
    if (target === 'online') {
      const s2 = await getSettings();
      await announceOnline(s2, { reason: 'mode' }).catch(() => {});
    }
    return;
  }

  // ==== Owner: /setfree channel=@x min=2 max=4 limit=12 ====
  if (cmd === '/setfree') {
    if (!owner) return;
    const payload = stripCommand(text);
    if (!payload) {
      await sendMessage(
        chatId,
        `⚙️ <b>Setting Free Mode</b>\n\nChannel: <b>${settings.free_channel}</b>\nAkun per klaim: <b>${settings.free_accounts_min}-${settings.free_accounts_max}</b>\nLimit harian: <b>${settings.free_daily_limit} orang</b>\n\nFormat ubah:\n<code>/setfree channel=@ampremiumfre min=2 max=4 limit=12</code>\n(boleh sebagian saja)`,
      );
      return;
    }
    const patch: Partial<BotSettings> = {};
    for (const part of payload.split(/\s+/)) {
      const [k, ...rest] = part.split('=');
      const v = rest.join('=');
      if (!k || !v) continue;
      if (k === 'channel') patch.free_channel = v.startsWith('@') ? v : '@' + v;
      else if (k === 'min') patch.free_accounts_min = parseInt(v, 10);
      else if (k === 'max') patch.free_accounts_max = parseInt(v, 10);
      else if (k === 'limit') patch.free_daily_limit = parseInt(v, 10);
    }
    const minV = patch.free_accounts_min ?? settings.free_accounts_min;
    const maxV = patch.free_accounts_max ?? settings.free_accounts_max;
    if (minV <= 0 || maxV < minV) {
      await sendMessage(chatId, '⚠️ Nilai min/max tidak valid.');
      return;
    }
    const { error } = await updateSettings(patch);
    if (error) { await sendMessage(chatId, `❌ ${error}`); return; }
    const s2 = await getSettings();
    await sendMessage(chatId, `✅ Setting disimpan.\n\nChannel: <b>${s2.free_channel}</b>\nAkun per klaim: <b>${s2.free_accounts_min}-${s2.free_accounts_max}</b>\nLimit harian: <b>${s2.free_daily_limit}</b>`);
    // Notify channel if limit was increased (owner added slots)
    const oldLimit = settings.free_daily_limit;
    const newLimit = s2.free_daily_limit;
    if (s2.mode === 'free' && newLimit > oldLimit) {
      const tambahan = newLimit - oldLimit;
      await announceOnline(s2, {
        reason: 'limit',
        header: `➕ <b>Kuota FREE ditambah!</b>\nOwner menambahkan <b>+${tambahan}</b> slot (total sekarang <b>${newLimit}</b> orang/hari).`,
      }).catch(() => {});
    }
    return;
  }

  // ==== Owner: /setcara <teks> ====
  if (cmd === '/setcara') {
    if (!owner) return;
    const body = stripCommand(text);
    if (!body) {
      await sendMessage(chatId, `📝 Teks cara pakai saat ini:\n\n${settings.free_instructions}\n\nGanti: <code>/setcara &lt;teks baru&gt;</code>`);
      return;
    }
    const { error } = await updateSettings({ free_instructions: body });
    if (error) { await sendMessage(chatId, `❌ ${error}`); return; }
    await sendMessage(chatId, `✅ Teks cara pakai diperbarui.\n\nPreview:\n\n${body}`);
    return;
  }

  // ==== Owner: /histfree [N|today|all] — histori klaim free ====
  if (cmd === '/histfree') {
    if (!owner) return;
    const arg = (stripCommand(text).split(/\s+/)[0] ?? '').toLowerCase();
    let q = sb().from('free_daily_claims').select('usage_date, user_id, username, accounts_given, claimed_at');
    let judul: string;
    if (arg === 'all') {
      q = q.order('claimed_at', { ascending: false }).limit(50);
      judul = '📜 <b>Histori Klaim Free (50 terakhir)</b>';
    } else if (arg === 'today' || arg === '') {
      q = q.eq('usage_date', todayJakarta()).order('claimed_at', { ascending: false });
      judul = `📜 <b>Histori Klaim Free Hari Ini</b> (${todayJakarta()})`;
    } else {
      const n = Math.min(Math.max(parseInt(arg, 10) || 20, 1), 100);
      q = q.order('claimed_at', { ascending: false }).limit(n);
      judul = `📜 <b>Histori Klaim Free (${n} terakhir)</b>`;
    }
    const { data, error } = await q;
    if (error) { await sendMessage(chatId, `❌ ${error.message}`); return; }
    const rows = (data ?? []) as Array<{ usage_date: string; user_id: number; username: string | null; accounts_given: number; claimed_at: string }>;
    const totalAkun = rows.reduce((a, r) => a + r.accounts_given, 0);
    const list = rows.map((r, i) => {
      const t = new Date(r.claimed_at).toISOString().replace('T', ' ').slice(5, 16);
      const who = r.username ? '@' + r.username : `<code>${r.user_id}</code>`;
      return `${i + 1}. ${who} • <b>${r.accounts_given}</b> akun • ${r.usage_date} ${t}`;
    }).join('\n');
    await sendMessage(
      chatId,
      `${judul}\n\nTotal user: <b>${rows.length}</b> • Total akun: <b>${totalAkun}</b>\n\n${list || '(kosong)'}\n\nFilter: <code>/histfree today</code> · <code>/histfree 30</code> · <code>/histfree all</code>`,
    );
    return;
  }





  // ==== /akun (jumlah) : owner + seller, kirim ke diri sendiri ====
  if (cmd === '/akun') {
    if (!seller) {
      await sendMessage(chatId, '❌ Fitur ini khusus owner & seller.');
      return;
    }
    const args = stripCommand(text).split(/\s+/).filter(Boolean);
    const jumlah = parseInt(args[0] ?? '1', 10);
    if (!Number.isFinite(jumlah) || jumlah <= 0 || jumlah > 20) {
      await sendMessage(chatId, '⚠️ Maksimal 20 akun setiap pengambilan. Format: <code>/akun 20</code>.');
      return;
    }
    const r = await sendAccountsTo(chatId, jumlah, username);
    if (!owner && r.sukses > 0) {
      await notifyOwnersAccountDelivery({ user_id: userId, username, accounts: r.sukses, source: 'RESELLER' });
    }
    if (r.kirim === 0) {
      await sendMessage(chatId, '⚠️ Stok akun habis.');
      return;
    }
    if (r.kirim < jumlah) {
      await sendMessage(chatId, `⚠️ Stok tersisa hanya ${r.kirim}, dikirim semuanya.`);
    }
    await sendMessage(
      chatId,
      `✅ Terkirim <b>${r.sukses}</b> akun.${r.gagal ? `\n❌ Gagal: ${r.gagal}` : ''}\n📦 Sisa stok: <b>${r.sisa}</b>.` +
        (!owner ? '\\n♾️ Tanpa batas harian.' : ''),
    );
    return;
  }


  // ==== /kirimakun (jumlah) (@user) : owner + seller ====
  if (cmd === '/kirimakun') {
    if (!owner) {
      await sendMessage(chatId, '❌ Perintah ini khusus owner.');
      return;
    }
    const args = stripCommand(text).split(/\s+/).filter(Boolean);
    if (args.length < 2) {
      await sendMessage(chatId, 'Format: <code>/kirimakun (jumlah) (@username)</code>\nContoh: <code>/kirimakun 3 @budi</code>');
      return;
    }
    const jumlah = parseInt(args[0], 10);
    const target = args[1];
    if (!Number.isFinite(jumlah) || jumlah <= 0 || jumlah > 100) {
      await sendMessage(chatId, '⚠️ Jumlah tidak valid (1-100).');
      return;
    }
    const t = await resolveTargetUser(target);
    if (!t) {
      await sendMessage(chatId, `❌ User <b>${target}</b> belum pernah /start ke bot.`);
      return;
    }
    // seller limit (owner bebas)
    if (!owner) {
      const used = await getSellerUsedToday(userId);
      const sisaLimit = SELLER_DAILY_LIMIT - used;
      if (sisaLimit <= 0) {
        await sendMessage(chatId, `⚠️ <b>Limit harian tercapai</b> (${used}/${SELLER_DAILY_LIMIT}). Coba lagi besok.`);
        await reportAbuseToOwners({ seller_id: userId, seller_username: username, attempted: jumlah, already_used: used, command: `/kirimakun ${jumlah} ${target}` });
        return;
      }
      if (jumlah > sisaLimit) {
        await sendMessage(
          chatId,
          `🚫 Melewati limit harian!\nSisa jatah kamu hari ini: <b>${sisaLimit}</b> akun (dari ${SELLER_DAILY_LIMIT}).\nLaporan otomatis dikirim ke owner.`,
        );
        await reportAbuseToOwners({ seller_id: userId, seller_username: username, attempted: jumlah, already_used: used, command: `/kirimakun ${jumlah} ${target}` });
        return;
      }
    }
    const r = await sendAccountsTo(t.chat_id, jumlah, t.username);
    if (r.kirim === 0) {
      await sendMessage(chatId, '⚠️ Stok akun habis.');
      return;
    }
    if (r.kirim < jumlah) {
      await sendMessage(chatId, `⚠️ Stok tersisa hanya ${r.kirim}, akan dikirim semuanya.`);
    }
    if (!owner) await addSellerUsage(userId, r.sukses);
    const usedNow = owner ? null : await getSellerUsedToday(userId);
    await sendMessage(
      chatId,
      `✅ Terkirim <b>${r.sukses}</b> akun ke ${t.username ? '@' + t.username : t.chat_id}${r.gagal ? `\n❌ Gagal: ${r.gagal}` : ''}\n\n📦 Sisa stok: <b>${r.sisa}</b> akun.` +
        (owner ? '' : `\n📊 Limit harian: <b>${usedNow}/${SELLER_DAILY_LIMIT}</b>`),
    );
    return;
  }

  // ==== Owner-only commands ====
  if (cmd === '/addakun') {
    if (!owner) {
      await sendMessage(chatId, '❌ Hanya owner yang bisa menambah akun.');
      return;
    }
    const payload = stripCommand(text);
    if (!payload) {
      await sendMessage(
        chatId,
        '📥 <b>Kirim data akunnya sekarang</b>\n\n' +
        'Tempel saja datanya di chat ini (tanpa perlu command lagi). Bot otomatis baca & susun rapi.\n\n' +
          'Boleh kirim:\n• email saja → bot otomatis bikin link maildropy.com-nya\n• email + link generator.email/maildropy\n• file .txt/.csv\n\n' +
          'Contoh:\n<code>email@x.com\nemail2@x.com\n\natau:\n1. email@x.com\nakses login: https://generator.email/email@x.com</code>\n\n' +
          'Boleh banyak akun sekaligus, format acak pun tetap kebaca.',
      );
      return;
    }
    const parsed = parseAccounts(payload);
    if (parsed.length === 0) {
      await sendMessage(chatId, '⚠️ Tidak ada akun (email) yang terbaca dari data itu.');
      return;
    }
    await saveAccounts(chatId, parsed);
    return;

  }

  if (cmd === '/listakun') {
    if (!owner) {
      await sendMessage(chatId, '❌ Hanya owner.');
      return;
    }
    const { count: total } = await sb().from('am_accounts').select('*', { count: 'exact', head: true });
    const { count: sisa } = await sb().from('am_accounts').select('*', { count: 'exact', head: true }).is('sent_to_chat_id', null);
    const { count: terpakai } = await sb().from('am_accounts').select('*', { count: 'exact', head: true }).not('sent_to_chat_id', 'is', null);
    const { data: preview } = await sb()
      .from('am_accounts')
      .select('email')
      .is('sent_to_chat_id', null)
      .order('id', { ascending: true })
      .limit(10);
    const list = (preview ?? []).map((r: any, i: number) => `${i + 1}. <code>${r.email}</code>`).join('\n');
    await sendMessage(
      chatId,
      `📊 <b>Stok Akun</b>\n\nTotal: ${total ?? 0}\nSisa: <b>${sisa ?? 0}</b>\nTerpakai: ${terpakai ?? 0}\n\n${list ? `10 berikutnya:\n${list}` : 'Stok kosong.'}`,
    );
    return;
  }

  if (cmd === '/addseller') {
    if (!owner) { await sendMessage(chatId, '❌ Hanya owner.'); return; }
    const arg = stripCommand(text).split(/\s+/)[0];
    if (!arg) {
      await sendMessage(chatId, 'Format: <code>/addseller @username</code> atau <code>/addseller 123456789</code>');
      return;
    }
    const t = await resolveTargetUser(arg);
    if (!t) {
      await sendMessage(chatId, `❌ User <b>${arg}</b> belum /start ke bot. Minta dia buka bot dan ketik /start dulu.`);
      return;
    }
    await sendMessage(chatId, `🕒 <b>ADDSELLER_PENDING</b>\nTarget: ${t.username ? '@' + t.username : 'tanpa username'}\nUser ID: <code>${t.chat_id}</code>\n\nBalas pesan ini dengan durasi reseller, contoh: <code>1 bulan</code>, <code>2 bulan</code>, <code>6 bulan</code>, <code>1 tahun</code> atau <code>30 hari</code>.`, { reply_markup: { force_reply: true, input_field_placeholder: 'Balas: 1 bulan' } });
    return;
  }

  if (cmd === '/removeseller') {
    if (!owner) {
      await sendMessage(chatId, '❌ Hanya owner.');
      return;
    }
    const arg = stripCommand(text).split(/\s+/)[0];
    if (!arg) {
      await sendMessage(chatId, 'Format: <code>/removeseller @username</code> atau <code>/removeseller 123456789</code>');
      return;
    }
    const t = await resolveTargetUser(arg);
    const targetId = t?.chat_id ?? (/^\d+$/.test(arg.replace(/^@/, '')) ? parseInt(arg.replace(/^@/, ''), 10) : null);
    if (!targetId) {
      await sendMessage(chatId, `❌ Tidak ditemukan.`);
      return;
    }
    await sb().from('bot_sellers').delete().eq('user_id', targetId);
    await sendMessage(chatId, `✅ Seller dihapus.`);
    return;
  }

  if (cmd === '/listseller') {
    if (!owner) {
      await sendMessage(chatId, '❌ Hanya owner.');
      return;
    }
    const { data } = await sb()
      .from('bot_sellers')
      .select('user_id, username, added_at, expires_at')
      .order('added_at', { ascending: true });
    const list = ((data ?? []) as any[])
      .map((r, i) => {
        const status = r.expires_at
          ? (new Date(r.expires_at).getTime() > Date.now() ? `aktif sampai ${formatSellerExpiry(new Date(r.expires_at))}` : `KEDALUWARSA • ${formatSellerExpiry(new Date(r.expires_at))}`)
          : 'seller lama (tanpa masa aktif)';
        return `${i + 1}. ${r.username ? '@' + r.username : ''} <code>${r.user_id}</code>\n   ${status}`;
      })
      .join('\n');
    await sendMessage(chatId, `🛒 <b>Daftar Seller</b> (${data?.length ?? 0})\n\n${list || '(kosong)'}`);
    return;
  }
}

export const Route = createFileRoute('/api/public/telegram/webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env.TELEGRAM_API_KEY;
        if (!apiKey) return new Response('missing TELEGRAM_API_KEY', { status: 500 });
        const expected = deriveSecret(apiKey);
        const actual = request.headers.get('X-Telegram-Bot-Api-Secret-Token') ?? '';
        if (!safeEqual(actual, expected)) return new Response('Unauthorized', { status: 401 });

        let update: any;
        try {
          update = await request.json();
        } catch {
          return Response.json({ ok: true });
        }
        try {
          await handleUpdate(update);
        } catch (e) {
          const message = e instanceof Error ? e.message : 'Unknown webhook handler error';
          console.error('handleUpdate error:', message);
          try {
            const { error } = await sb().from('bot_monitor_events').insert({
              level: 'error',
              source: 'telegram-webhook',
              message: 'Webhook handler failed',
            });
            if (error) console.error('Bot error could not be recorded:', error.message);
          } catch {
            console.error('Bot error could not be recorded.');
          }
        }
        return Response.json({ ok: true });
      },
    },
  },
});
