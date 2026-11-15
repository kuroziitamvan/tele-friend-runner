ALTER TABLE public.bot_sellers
ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_bot_sellers_expires_at
ON public.bot_sellers (expires_at);