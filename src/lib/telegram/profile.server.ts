import { timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export class ProfileUpdateError extends Error {
  constructor(
    public readonly stage: string,
    public readonly status = 502,
  ) {
    super(stage);
  }
}

export function authorizedProfileRequest(request: Request, secret: string | undefined): boolean {
  if (!secret) return false;
  const supplied = request.headers.get("authorization") ?? "";
  const actual = new TextEncoder().encode(supplied);
  const expected = new TextEncoder().encode(`Bearer ${secret}`);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function profileDescription(startedAt: string, now: number) {
  const start = Date.parse(startedAt);
  if (!Number.isFinite(start) || start > now)
    throw new ProfileUpdateError("invalid_persisted_start", 503);
  const runtimeHours = Math.floor((now - start) / 3_600_000);
  const description = `⚡ Online • Runtime: ${runtimeHours} Jam • Owner: @jeperiy`;
  if (Array.from(description).length > 120) throw new ProfileUpdateError("bio_too_long", 503);
  return { runtimeHours, description };
}

export async function updateProfile(
  db: SupabaseClient,
  botToken: string | undefined,
  fetchTelegram: typeof fetch = fetch,
  now = Date.now(),
) {
  if (!botToken) throw new ProfileUpdateError("TELEGRAM_BOT_TOKEN_missing", 503);
  let settings: { bot_started_at: string; bot_bio_updated_at: string | null } | null;
  try {
    const result = await db
      .from("bot_settings")
      .select("bot_started_at, bot_bio_updated_at")
      .eq("id", 1)
      .maybeSingle();
    if (result.error) {
      throw new ProfileUpdateError(
        result.error.message.includes("1016") ? "database_dns_1016" : "database_lookup_failed",
      );
    }
    settings = result.data;
  } catch (error) {
    if (error instanceof ProfileUpdateError) throw error;
    throw new ProfileUpdateError("database_lookup_transport_failed");
  }
  if (!settings?.bot_started_at) throw new ProfileUpdateError("persisted_start_missing", 503);
  const { runtimeHours, description } = profileDescription(settings.bot_started_at, now);
  const lastUpdate = settings.bot_bio_updated_at ? Date.parse(settings.bot_bio_updated_at) : 0;
  // Persisted throttle survives deployments; the independent hourly workflow remains unchanged in cadence.
  if (lastUpdate > 0 && now - lastUpdate >= 0 && now - lastUpdate < 55 * 60_000) {
    return { ok: true, skipped: "bio_recently_updated", runtime_hours: runtimeHours };
  }

  let response: Response;
  try {
    response = await fetchTelegram(
      `https://api.telegram.org/bot${botToken}/setMyShortDescription`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ short_description: description }),
        signal: AbortSignal.timeout(15_000),
        redirect: "manual",
      },
    );
  } catch {
    // Fetch errors may contain the token-bearing URL: never log or return the original error.
    throw new ProfileUpdateError("telegram_transport_failed");
  }
  const raw = await response.text();
  let result: { ok?: boolean };
  try {
    result = JSON.parse(raw);
  } catch {
    throw new ProfileUpdateError(
      raw.includes("1016") ? "telegram_dns_1016" : "telegram_invalid_response",
    );
  }
  if (!response.ok || result?.ok !== true)
    throw new ProfileUpdateError(`telegram_rejected_http_${response.status}`);
  try {
    const { data, error } = await db
      .from("bot_settings")
      .update({ bot_bio_updated_at: new Date(now).toISOString() })
      .eq("id", 1)
      .select("id");
    if (error || !data?.length) throw new ProfileUpdateError("database_timestamp_write_failed");
  } catch {
    throw new ProfileUpdateError("database_timestamp_write_failed");
  }
  return { ok: true, runtime_hours: runtimeHours, description };
}
