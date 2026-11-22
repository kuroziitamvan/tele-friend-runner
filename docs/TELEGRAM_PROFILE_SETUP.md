# Telegram profile updater

## Diagnosis (2026-11-22)

The published handler runs and catches a database client error containing `error code: 1016`.
Its first outbound request is the `bot_settings` read, before the Telegram request.
The legacy `TELEFRIEND_SUPABASE_URL` fails DNS resolution; the managed current-project
database resolves and the identical settings lookup returns HTTP 200. The hosting
proxy records the application's JSON error, rather than generating it. Adding a
Telegram token cannot fix a failed database lookup. No bundler/runtime configuration
change is needed. The corrected handler identifies itself with
`X-Profile-Updater-Version: managed-db-v2` to distinguish an old published deployment.

## Configuration

- Lovable: existing `CONTROL_PANEL_SECRET` authenticates this endpoint; existing
  `TELEGRAM_BOT_TOKEN` is used only against `https://api.telegram.org`.
- The generated server database client uses managed `SUPABASE_URL` and
  `SUPABASE_SERVICE_ROLE_KEY`; these are supplied by Cloud, not user configuration.
- `TELEGRAM_API_KEY` and all existing bot handlers are untouched.
- GitHub repository secret **CONTROL_PANEL_SECRET** must match the existing Lovable
  secret. The workflow stops with an explicit error if this is absent. Repository
  secret availability cannot be established from Lovable's secret listing.
  Never put secrets in source, workflow literals, URLs, or chat.
- Publish the project before expecting the corrected production endpoint. GitHub
  Actions runs on the repository default branch; scheduled workflows must be enabled.

Both GET and POST require `Authorization: Bearer <CONTROL_PANEL_SECRET>`; use POST
for automation. Unauthenticated calls return 401, do not read the database and do
not modify Telegram. The hourly workflow runs at `0 * * * *`, calls only `/profile`,
checks HTTP success and `ok: true`, and never invokes the daily backup endpoint.
GitHub scheduling can be delayed by GitHub, so the cron is hourly, not an exact-time SLA.

## Runtime semantics

No schema change is needed: migration `20261122010000_bot_profile_runtime.sql`
already initialized `bot_settings.bot_started_at` once with a database timestamp.
`bot_bio_updated_at` records successful updates; a persisted 55-minute throttle
prevents redundant writes. Runtime is elapsed whole hours from that persisted
origin, not serverless process uptime. It does not prove continuous bot availability.
Deployments, hourly jobs and failed calls do not reset the origin. An intentional
runtime reset is a privileged update of `bot_started_at` and clearing
`bot_bio_updated_at`; it is not exposed through the public endpoint.

## Verification

Tests cover the 120-character cap, persisted whole-hour runtime, owner, authentication,
throttle boundaries, database DNS failure before Telegram, Telegram rejection,
and failure to persist the successful-update timestamp.
For real verification, call the authenticated updater, read
`getMyShortDescription` directly using the server-held token, and verify
`bot_bio_updated_at` in Cloud. Local success does not establish published success;
check the version header and repeat after publishing. Failures return a fixed
stage code and proper non-2xx status; token-bearing transport errors are never printed.
