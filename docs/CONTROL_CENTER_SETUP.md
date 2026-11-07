# Kurozi Bot Control Center — webhook mode

Dashboard monitoring and control for the existing Lovable-hosted Telegram webhook. No VPS runner is required for webhook start/stop/restart.

## What the controls do

- **Start** calls Telegram `setWebhook` with `TELEGRAM_WEBHOOK_URL`.
- **Stop** calls Telegram `deleteWebhook` and keeps pending updates (does not drop queued updates).
- **Restart** deletes and re-registers the webhook.
- This does **not** stop or restart the Lovable hosting runtime. It controls whether Telegram delivers updates to the bot webhook.

## Required server secrets

Configure these in the Lovable Cloud project secrets (server-side only):

- `TELEGRAM_API_KEY` — existing Telegram connection API key used by the bot.
- `LOVABLE_API_KEY` — existing gateway credential used by the Telegram webhook.
- `SUPABASE_URL` — existing Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY` — existing service role key; never expose it to the browser.
- `TELEGRAM_WEBHOOK_URL` — exact public production URL of the existing handler, e.g. `https://YOUR-PUBLISHED-DOMAIN/api/public/telegram/webhook`. Use the published production domain, not a temporary preview URL.
- `CONTROL_PANEL_SECRET` — a new long random password used by the dashboard API. Keep it private; do not commit it.

The dashboard asks for `CONTROL_PANEL_SECRET` in the Overview page. It stays in page memory and is sent only in the request header to the same origin.

## Database migration

Apply `supabase/migrations/202611080001_bot_monitoring.sql` to the connected Supabase database using the Supabase SQL Editor or your normal migration workflow. It adds chat metadata counters and the event log table. The bot records chat ID, username, display name, chat type, first/last seen, message count, and generic event messages. It does not store message bodies.

The service-role key is used only by server handlers. Row-level security is enabled on the event table with no browser access policies.

## Activation checklist

1. Confirm the existing Lovable server secrets above are present.
2. Set `TELEGRAM_WEBHOOK_URL` to the published app webhook URL.
3. Apply the SQL migration.
4. Publish/redeploy the Lovable app so the new API route and webhook instrumentation are deployed.
5. Open Overview, enter the exact `CONTROL_PANEL_SECRET`, then press Refresh.
6. Use Start. Confirm the webhook status changes to active.
7. Send a message to the Telegram bot and verify the Users and Logs pages.

## Limitations

- No CPU/RAM/disk or process uptime metrics: serverless hosting does not expose a persistent bot process to this dashboard.
- Stop disables Telegram webhook delivery. Telegram may retain pending updates; they are not deliberately discarded.
- Logs capture generic incoming-update events and handler failures, not message content or full stack traces.
- If another webhook URL is currently configured for this Telegram bot, Start will replace it. Check before activating.
