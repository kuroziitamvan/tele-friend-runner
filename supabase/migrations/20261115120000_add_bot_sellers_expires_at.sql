-- Add reseller expiry support. Safe to run on existing installations.
ALTER TABLE public.bot_sellers
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

-- Refresh PostgREST's schema cache so the webhook can use the new column immediately.
NOTIFY pgrst, 'reload schema';
