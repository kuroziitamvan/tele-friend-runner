import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  Activity, AlertTriangle, ArrowUpRight, Bot, CircleHelp, Cpu, Database, FileText, Gauge, LayoutDashboard,
  Menu, MessageCircle, RefreshCw, Search, Settings2, ShieldCheck, Terminal,
  Users, WifiOff, X, Zap,
} from "lucide-react";

export const Route = createFileRoute("/")({ component: Index });

type Section = "overview" | "users" | "logs" | "warnings" | "settings";
const nav: { id: Section; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Ringkasan", icon: LayoutDashboard },
  { id: "users", label: "Pengguna & Chat", icon: Users },
  { id: "logs", label: "Log aktivitas", icon: Terminal },
  { id: "warnings", label: "Peringatan", icon: AlertTriangle },
  { id: "settings", label: "Pengaturan", icon: Settings2 },
];

function Index() {
  const [section, setSection] = useState<Section>("overview");
  const [mobileNav, setMobileNav] = useState(false);
  const [query, setQuery] = useState("");
  const [controlSecret, setControlSecret] = useState("");
  const [logLevel, setLogLevel] = useState("Semua level");
  const title = nav.find((n) => n.id === section)?.label ?? "Ringkasan";

  return (
    <main className="min-h-screen bg-[#080d17] text-slate-100">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-48 left-1/3 h-[520px] w-[520px] rounded-full bg-cyan-500/[0.07] blur-[130px]" />
        <div className="absolute bottom-0 right-0 h-[420px] w-[420px] rounded-full bg-blue-600/[0.06] blur-[130px]" />
      </div>
      <div className="relative mx-auto flex min-h-screen max-w-[1600px]">
        {mobileNav && <button aria-label="Tutup menu" onClick={() => setMobileNav(false)} className="fixed inset-0 z-30 bg-black/60 lg:hidden" />}
        <aside className={`fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-white/[0.07] bg-[#0b1220] px-5 py-6 transition-transform lg:static lg:translate-x-0 ${mobileNav ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="flex items-center gap-3 px-1">
            <div className="grid h-10 w-10 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300"><Bot size={22}/></div>
            <div><div className="text-sm font-semibold tracking-wide">KUROZI</div><div className="text-[11px] text-slate-500">BOT CONTROL CENTER</div></div>
            <button onClick={() => setMobileNav(false)} className="ml-auto text-slate-500 lg:hidden"><X size={18}/></button>
          </div>
          <div className="mt-10 px-2 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-600">Workspace</div>
          <nav className="mt-3 space-y-1">
            {nav.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => { setSection(id); setMobileNav(false); }} className={`group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[13px] transition ${section === id ? "border border-cyan-300/15 bg-cyan-300/[0.09] text-cyan-200 shadow-[inset_2px_0_0_#67e8f9]" : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100"}`}>
                <Icon size={17} strokeWidth={1.8}/><span>{label}</span>
                {id === "warnings" && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-amber-400"/>}
              </button>
            ))}
          </nav>
          <div className="mt-auto rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-300"><ShieldCheck size={15} className="text-cyan-300"/> Status keamanan</div>
            <p className="mt-2 text-[11px] leading-5 text-slate-500">Kontrol proses hanya aktif setelah webhook VPS terautentikasi.</p>
            <div className="mt-3 flex items-center gap-2 text-[10px] text-amber-300"><span className="h-1.5 w-1.5 rounded-full bg-amber-400"/> Runner belum terhubung</div>
          </div>
          <div className="mt-4 flex items-center justify-between px-1 text-[10px] text-slate-600"><span>Kurozi • Tele Friend</span><span>v1.0</span></div>
        </aside>

        <section className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-white/[0.07] bg-[#080d17]/85 px-5 backdrop-blur-xl md:px-9">
            <div className="flex items-center gap-3">
              <button onClick={() => setMobileNav(true)} className="rounded-lg p-2 text-slate-400 hover:bg-white/5 lg:hidden"><Menu size={19}/></button>
              <div><div className="text-[11px] text-slate-500">Workspace / {title}</div><h1 className="mt-1 text-[17px] font-semibold tracking-tight">{title}</h1></div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 rounded-full border border-amber-400/15 bg-amber-400/[0.06] px-3 py-2 text-[11px] text-amber-200 sm:flex"><WifiOff size={13}/> Runner offline</div>
              <button title="Bantuan" className="rounded-xl border border-white/[0.08] p-2.5 text-slate-400 hover:bg-white/5"><CircleHelp size={17}/></button>
              <div className="grid h-9 w-9 place-items-center rounded-full border border-cyan-300/20 bg-cyan-300/10 text-xs font-semibold text-cyan-200">K</div>
            </div>
          </header>

          <div className="mx-auto max-w-[1320px] px-5 py-8 md:px-9 md:py-10">
            {section === "overview" && <Overview onNavigate={setSection} controlSecret={controlSecret} setControlSecret={setControlSecret}/>}
            {section === "users" && <UsersPage query={query} setQuery={setQuery} controlSecret={controlSecret}/>}
            {section === "logs" && <LogsPage logLevel={logLevel} setLogLevel={setLogLevel} controlSecret={controlSecret}/>}
            {section === "warnings" && <WarningsPage/>}
            {section === "settings" && <SettingsPage/>}
            <footer className="mt-12 flex flex-col gap-2 border-t border-white/[0.06] pt-5 text-[10px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
              <span>© 2026 Kurozi Bot Control Center</span><span>Data ditampilkan hanya jika tersedia dari sumber asli.</span>
            </footer>
          </div>
        </section>
      </div>
    </main>
  );
}

function PageHeading({ eyebrow, title, desc, action }: { eyebrow: string; title: string; desc: string; action?: React.ReactNode }) {
  return <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="text-[10px] font-semibold uppercase tracking-[.2em] text-cyan-300">{eyebrow}</div><h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">{title}</h2><p className="mt-2 max-w-2xl text-[13px] leading-6 text-slate-500">{desc}</p></div>{action}</div>;
}
function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/[0.075] bg-[#0d1524]/85 shadow-[0_14px_50px_rgba(0,0,0,.12)] ${className}`}>{children}</div>;
}
function Empty({ icon: Icon, title, desc }: { icon: typeof Database; title: string; desc: string }) {
  return <div className="flex min-h-[220px] flex-col items-center justify-center px-6 py-10 text-center"><div className="grid h-12 w-12 place-items-center rounded-2xl border border-white/[0.07] bg-white/[0.025] text-slate-500"><Icon size={21}/></div><div className="mt-4 text-sm font-medium text-slate-300">{title}</div><p className="mt-2 max-w-sm text-xs leading-5 text-slate-600">{desc}</p></div>;
}
function Metric({ label, value, note, icon: Icon, tone = "cyan" }: { label: string; value: string; note: string; icon: typeof Activity; tone?: "cyan" | "blue" | "amber" | "rose" }) {
  const colors = { cyan: "text-cyan-300 bg-cyan-300/10", blue: "text-blue-300 bg-blue-300/10", amber: "text-amber-300 bg-amber-300/10", rose: "text-rose-300 bg-rose-300/10" };
  return <Panel className="p-5"><div className="flex items-start justify-between"><span className="text-xs text-slate-500">{label}</span><span className={`grid h-9 w-9 place-items-center rounded-xl ${colors[tone]}`}><Icon size={17}/></span></div><div className="mt-5 text-[27px] font-semibold tracking-tight text-slate-200">{value}</div><div className="mt-1 text-[11px] text-slate-600">{note}</div></Panel>;
}
function Overview({ onNavigate, controlSecret, setControlSecret }: { onNavigate: (s: Section) => void; controlSecret: string; setControlSecret: (s: string) => void }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const [status, setStatus] = useState("unknown");
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [pendingUpdates, setPendingUpdates] = useState<number | null>(null);
  const [lastError, setLastError] = useState("");
  const refreshStatus = useCallback(async () => {
    if (!controlSecret) return;
    try {
      const response = await fetch("/api/admin/bot-control", { headers: { "x-control-secret": controlSecret } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Gagal membaca status");
      setStatus(data.status);
      setPendingUpdates(data.webhook?.pending_updates ?? null);
      setLastError(data.webhook?.last_error ?? "");
    } catch (error) { setFeedback(error instanceof Error ? error.message : "Koneksi gagal"); }
  }, [controlSecret]);
  useEffect(() => { void refreshStatus(); }, [refreshStatus]);
  return <>
    <PageHeading eyebrow="Monitor real-time" title="Kontrol bot, dalam satu tempat." desc="Pantau aktivitas Telegram bot Tele Friend dan kendalikan penerimaan update melalui webhook Telegram." action={<button onClick={() => onNavigate("settings")} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-xs text-slate-300 transition hover:border-cyan-300/30 hover:text-cyan-200"><Settings2 size={14}/> Konfigurasi webhook</button>}/>
    <Panel className="mb-6 overflow-hidden">
      <div className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between md:p-6">
        <div className="flex items-center gap-4"><div className={`grid h-12 w-12 place-items-center rounded-2xl border ${status === "active" ? "border-emerald-300/15 bg-emerald-300/[0.07] text-emerald-300" : "border-amber-300/15 bg-amber-300/[0.07] text-amber-300"}`}>{status === "active" ? <Activity size={22}/> : <WifiOff size={22}/>}</div><div><div className="flex items-center gap-2 text-sm font-semibold">{status === "active" ? "Webhook aktif" : status === "stopped" ? "Webhook nonaktif" : status === "different_webhook" ? "Webhook lain terpasang" : "Status belum diperiksa"} <span className={`rounded-full border px-2 py-0.5 text-[9px] font-medium ${status === "active" ? "border-emerald-300/20 bg-emerald-300/[0.07] text-emerald-200" : "border-amber-300/20 bg-amber-300/[0.07] text-amber-200"}`}>{status.toUpperCase()}</span></div><p className="mt-1 text-xs text-slate-500">Kontrol penerimaan update Telegram melalui webhook.</p></div></div>
        <div className="flex flex-wrap gap-2">
          {["start", "restart", "stop"].map((action) => <button key={action} disabled={!controlSecret || pending} onClick={() => setConfirm(action)} className={`rounded-lg border px-4 py-2 text-xs font-medium capitalize transition disabled:cursor-not-allowed disabled:opacity-40 ${action === "stop" ? "border-rose-300/20 text-rose-200 hover:bg-rose-300/10" : "border-cyan-300/20 text-cyan-200 hover:bg-cyan-300/10"}`}>{action}</button>)}
          <button onClick={() => void refreshStatus()} disabled={!controlSecret || pending} className="rounded-lg border border-white/10 px-3 py-2 text-slate-400 disabled:opacity-40"><RefreshCw size={14}/></button>
        </div>
      </div>
      <div className="border-t border-white/[0.06] p-5">
        <label className="mb-2 block text-[11px] text-slate-500">Kunci akses panel (CONTROL_PANEL_SECRET)</label>
        <input type="password" value={controlSecret} onChange={e=>setControlSecret(e.target.value)} placeholder="Masukkan secret panel dari Lovable Cloud" className="h-10 w-full max-w-lg rounded-lg border border-white/10 bg-black/20 px-3 text-xs text-slate-200 outline-none focus:border-cyan-300/40"/>
        <p className="mt-2 text-[10px] text-slate-600">Kunci hanya disimpan di memori halaman ini dan tidak dimasukkan ke URL.</p>
        {feedback && <p className="mt-3 text-xs text-amber-300">{feedback}</p>}
      </div>
      <div className="grid grid-cols-1 border-t border-white/[0.06] sm:grid-cols-3">
        {[["Update tertunda",pendingUpdates === null ? "Belum tersedia" : String(pendingUpdates)],["Kontrol",controlSecret ? "Terautentikasi saat request" : "Belum login"],["Webhook error",lastError || "Tidak ada / belum tersedia"]].map(([k,v],i)=><div key={k} className={`px-5 py-4 ${i ? "border-t border-white/[0.06] sm:border-l sm:border-t-0" : ""}`}><div className="text-[10px] text-slate-600">{k}</div><div className="mt-1.5 break-words text-xs font-medium text-slate-400">{v}</div></div>)}
      </div>
    </Panel>
    {confirm && <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"><Panel className="w-full max-w-sm p-5"><div className="font-semibold capitalize">Konfirmasi {confirm}</div><p className="mt-2 text-sm text-slate-400">Aksi ini akan {confirm === "stop" ? "menonaktifkan webhook dan menghentikan penerimaan update Telegram" : confirm === "restart" ? "memasang ulang webhook Telegram" : "mengaktifkan webhook Telegram"}.</p><div className="mt-5 flex gap-2"><button onClick={()=>setConfirm(null)} className="flex-1 rounded-lg border border-white/10 px-4 py-2.5 text-sm text-slate-300">Batal</button><button disabled={pending} onClick={async()=>{setPending(true);setFeedback("");try{const r=await fetch("/api/admin/bot-control",{method:"POST",headers:{"Content-Type":"application/json","x-control-secret":controlSecret},body:JSON.stringify({action:confirm})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Aksi gagal");setFeedback("Berhasil menjalankan "+confirm.toUpperCase());setConfirm(null);await refreshStatus();}catch(e){setFeedback(e instanceof Error?e.message:"Aksi gagal");}finally{setPending(false);}}} className="flex-1 rounded-lg bg-cyan-300 px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-50">{pending?"Memproses...":"Konfirmasi"}</button></div></Panel></div>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label="Total pengguna" value="—" note="Menunggu data chat" icon={Users}/>
      <Metric label="Pesan hari ini" value="—" note="Data belum tersedia" icon={MessageCircle} tone="blue"/>
      <Metric label="Error tercatat" value="—" note="Log belum terhubung" icon={Activity} tone="rose"/>
      <Metric label="Peringatan aktif" value="—" note="Belum ada sumber telemetry" icon={AlertTriangle} tone="amber"/>
    </div>
    <div className="mt-6 grid gap-5 xl:grid-cols-[1.45fr_1fr]">
      <Panel><div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4"><div><div className="text-sm font-medium">Aktivitas terbaru</div><div className="mt-1 text-[11px] text-slate-600">Event dari bot dan runner</div></div><button onClick={() => onNavigate("logs")} className="text-[11px] text-cyan-300 hover:text-cyan-200">Lihat semua <ArrowUpRight className="ml-1 inline" size={12}/></button></div><Empty icon={FileText} title="Belum ada log yang tersambung" desc="Log akan muncul di sini setelah webhook menerima aktivitas bot."/></Panel>
      <Panel><div className="border-b border-white/[0.06] px-5 py-4"><div className="text-sm font-medium">Resource server</div><div className="mt-1 text-[11px] text-slate-600">Pemakaian host secara langsung</div></div><div className="space-y-5 p-5">{[["CPU",Cpu],["Memori",Gauge],["Penyimpanan",Database]].map(([label, Icon]: any)=><div key={label}><div className="mb-2 flex items-center justify-between text-xs"><span className="text-slate-400">{label}</span><span className="text-slate-600">Belum tersedia</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/[0.05]"><div className="h-full w-0 rounded-full bg-cyan-300"/></div></div>)}<div className="rounded-xl border border-cyan-300/10 bg-cyan-300/[0.035] p-3 text-[11px] leading-5 text-slate-500">Metrik akan aktif setelah agen runner terpasang dan mengirim heartbeat valid.</div></div></Panel>
    </div>

  </>;
}
function UsersPage({ query, setQuery, controlSecret }: { query: string; setQuery: (s: string) => void; controlSecret: string }) {
  const [users, setUsers] = useState<any[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!controlSecret) return;
    fetch("/api/admin/bot-control", { headers: { "x-control-secret": controlSecret } })
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error || "Gagal memuat pengguna"); setUsers(d.users ?? []); })
      .catch(e => setError(e instanceof Error ? e.message : "Gagal memuat data"));
  }, [controlSecret]);
  const filtered = users.filter(u => [u.username, u.first_name, String(u.chat_id)].join(" ").toLowerCase().includes(query.toLowerCase()));
  return <><PageHeading eyebrow="Telegram audience" title="Pengguna & Chat" desc="Daftar chat yang pernah berinteraksi dengan bot. Isi pesan tidak disimpan."/><Panel className="mb-4 p-3"><div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-black/10 px-3"><Search size={16} className="text-slate-600"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari nama, username, atau Telegram ID..." className="h-10 w-full bg-transparent text-xs text-slate-200 outline-none placeholder:text-slate-600"/></div></Panel><Panel><div className="grid grid-cols-5 border-b border-white/[0.06] px-5 py-3 text-[10px] font-medium uppercase tracking-wider text-slate-600"><span className="col-span-2">Pengguna</span><span>Telegram ID</span><span>Pesan</span><span>Terakhir aktif</span></div>{error ? <p className="p-5 text-xs text-amber-300">{error}</p> : !controlSecret ? <Empty icon={Users} title="Masukkan kunci akses" desc="Isi CONTROL_PANEL_SECRET di halaman Ringkasan untuk memuat daftar pengguna."/> : filtered.length === 0 ? <Empty icon={Users} title="Belum ada pengguna tercatat" desc="Pengguna akan muncul setelah bot menerima chat dan migrasi monitoring diterapkan."/> : filtered.map(u=><div key={u.chat_id} className="grid grid-cols-5 items-center border-b border-white/[0.04] px-5 py-4 text-xs last:border-0"><div className="col-span-2 min-w-0"><div className="truncate font-medium text-slate-200">{u.first_name || "Telegram user"}</div><div className="truncate text-[10px] text-slate-500">{u.username ? "@"+u.username : "Tanpa username"} · {u.chat_type || "chat"}</div></div><span className="text-slate-400">{u.chat_id}</span><span className="text-slate-300">{u.message_count ?? "—"}</span><span className="text-[10px] text-slate-500">{u.last_seen_at ? new Date(u.last_seen_at).toLocaleString("id-ID") : "—"}</span></div>)}</Panel></>;
}
function LogsPage({ logLevel, setLogLevel, controlSecret }: { logLevel: string; setLogLevel: (s: string) => void; controlSecret: string }) {
  const [events, setEvents] = useState<any[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(() => { if (!controlSecret) return; fetch("/api/admin/bot-control", { headers: { "x-control-secret": controlSecret } }).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Gagal memuat log");setEvents(d.events??[]);}).catch(e=>setError(e instanceof Error?e.message:"Gagal memuat log")); }, [controlSecret]);
  useEffect(() => { load(); }, [load]);
  const filtered = events.filter(e => logLevel === "Semua level" || (logLevel === "Info" && e.level === "info") || (logLevel === "Warning" && e.level === "warning") || (logLevel === "Error" && e.level === "error"));
  return <><PageHeading eyebrow="Observability" title="Log aktivitas" desc="Jejak event, error, dan aktivitas sistem bot. Isi pesan Telegram tidak ditampilkan." action={<button onClick={load} disabled={!controlSecret} className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] px-3 py-2 text-xs text-slate-300 disabled:opacity-40"><RefreshCw size={13}/> Refresh</button>}/><Panel><div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] p-4"><div className="flex items-center gap-2 text-xs text-slate-400"><Terminal size={15}/> Event tersimpan</div><select value={logLevel} onChange={e=>setLogLevel(e.target.value)} className="rounded-lg border border-white/10 bg-[#101a2b] px-3 py-2 text-xs text-slate-300 outline-none"><option>Semua level</option><option>Info</option><option>Warning</option><option>Error</option></select></div>{error ? <p className="p-5 text-xs text-amber-300">{error}</p> : filtered.length === 0 ? <Empty icon={Terminal} title="Belum ada event" desc="Event webhook akan tercatat setelah migrasi monitoring diterapkan dan bot menerima update."/> : filtered.map(e=><div key={e.id} className="flex items-start gap-3 border-b border-white/[0.04] px-5 py-4 last:border-0"><span className={`mt-1 h-2 w-2 rounded-full ${e.level==="error"?"bg-rose-400":e.level==="warning"?"bg-amber-300":"bg-cyan-300"}`}/><div className="min-w-0 flex-1"><div className="text-xs text-slate-200">{e.message}</div><div className="mt-1 text-[10px] text-slate-600">{e.source} · {new Date(e.created_at).toLocaleString("id-ID")}</div></div><span className="text-[9px] uppercase text-slate-500">{e.level}</span></div>)}</Panel></>;
}
function WarningsPage() {
  return <><PageHeading eyebrow="System health" title="Peringatan" desc="Pantau masalah koneksi, kegagalan berulang, dan anomali resource server."/><Panel><Empty icon={ShieldCheck} title="Belum ada data peringatan" desc="Sistem belum menerima telemetry dari runner. Tidak ada status aman atau bermasalah yang akan diasumsikan tanpa data."/></Panel></>;
}
function SettingsPage() {
  return <><PageHeading eyebrow="Configuration" title="Pengaturan koneksi" desc="Konfigurasi jembatan aman antara dashboard dan runner di server bot."/><div className="grid gap-5 lg:grid-cols-2"><Panel className="p-5"><div className="flex items-center gap-2 text-sm font-medium"><Zap size={16} className="text-cyan-300"/> Webhook Telegram</div><p className="mt-2 text-xs leading-5 text-slate-500">Dashboard mengendalikan penerimaan update Telegram melalui webhook yang berjalan di Lovable. Ini bukan kontrol proses hosting atau server.</p><div className="mt-5 rounded-xl border border-amber-300/15 bg-amber-300/[0.04] p-3 text-xs text-amber-200">Status: belum dikonfigurasi</div><div className="mt-4 space-y-3 text-xs"><SettingRow label="Endpoint runner" value="Belum diatur"/><SettingRow label="Autentikasi" value="Belum terhubung"/><SettingRow label="Heartbeat" value="Belum tersedia"/></div></Panel><Panel className="p-5"><div className="flex items-center gap-2 text-sm font-medium"><ShieldCheck size={16} className="text-cyan-300"/> Keamanan & privasi</div><div className="mt-4 space-y-4"><SettingRow label="Kontrol proses" value="Terkunci sampai runner aktif"/><SettingRow label="Penyimpanan isi pesan" value="Tidak disimpan"/><SettingRow label="Kredensial" value="Server-side only"/></div><div className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-[11px] leading-5 text-slate-500">Jangan masukkan token Telegram, API hash, atau session string ke kolom browser. Simpan kredensial hanya melalui environment secrets di server.</div></Panel></div></>;
}
function SettingRow({ label, value }: { label: string; value: string }) { return <div className="flex items-center justify-between gap-3 border-b border-white/[0.05] pb-3 last:border-0 last:pb-0"><span className="text-slate-500">{label}</span><span className="text-right text-slate-300">{value}</span></div>; }
