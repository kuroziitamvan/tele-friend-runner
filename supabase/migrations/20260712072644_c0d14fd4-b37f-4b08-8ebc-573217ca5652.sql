ALTER TABLE public.bot_settings
ADD COLUMN IF NOT EXISTS last_online_date date,
ADD COLUMN IF NOT EXISTS last_limit_full_date date;