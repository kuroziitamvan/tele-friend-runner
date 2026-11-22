import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Kurozi Bot Control Center — Status Layanan" },
      { name: "description", content: "Status halaman Kurozi dan layanan bot Telegram." },
      { property: "og:title", content: "Kurozi Bot Control Center — Status Layanan" },
      { property: "og:description", content: "Status halaman Kurozi dan layanan bot Telegram." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080d17] px-6 text-slate-100">
      <section className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0d1524] p-8 text-center shadow-2xl">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-xl font-bold text-cyan-200">
          K
        </div>
        <h1 className="mt-5 text-xl font-semibold">Kurozi • Tele Friend</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          Halaman dashboard pemantauan telah dinonaktifkan. Layanan bot Telegram tetap terpisah dari
          halaman ini.
        </p>
      </section>
    </main>
  );
}
