import { createFileRoute } from "@tanstack/react-router";

async function handleProfile(request: Request) {
  const { authorizedProfileRequest, updateProfile, ProfileUpdateError } =
    await import("@/lib/telegram/profile.server");
  // Reuse the existing server-only control secret; no new Lovable secret or connector change.
  const secret = process.env["CONTROL_PANEL_SECRET"];
  const headers = { "Cache-Control": "no-store", "X-Profile-Updater-Version": "managed-db-v2" };
  if (!secret)
    return Response.json(
      { ok: false, error: "profile_auth_not_configured" },
      { status: 503, headers },
    );
  if (!authorizedProfileRequest(request, secret))
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401, headers });
  try {
    // Use the current project's generated runtime client, not the obsolete TELEFRIEND address.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return Response.json(await updateProfile(supabaseAdmin, process.env["TELEGRAM_BOT_TOKEN"]), {
      headers,
    });
  } catch (error) {
    const stage =
      error instanceof ProfileUpdateError ? error.stage : "profile_runtime_configuration_failed";
    const status = error instanceof ProfileUpdateError ? error.status : 503;
    console.error("Bot profile updater failed", { stage });
    return Response.json({ ok: false, error: stage }, { status, headers });
  }
}

export const Route = createFileRoute("/api/public/telegram/profile")({
  server: {
    handlers: {
      GET: ({ request }) => handleProfile(request),
      POST: ({ request }) => handleProfile(request),
    },
  },
});
