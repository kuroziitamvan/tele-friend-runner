-- Persist the bot's runtime origin and throttle profile bio updates.
alter table public.bot_settings
  add column if not exists bot_started_at timestamptz not null default now();

alter table public.bot_settings
  add column if not exists bot_bio_updated_at timestamptz;
