
CREATE TABLE public.bot_users (
  chat_id BIGINT PRIMARY KEY,
  username TEXT,
  first_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.bot_users TO service_role;
ALTER TABLE public.bot_users ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.am_accounts (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  login_url TEXT NOT NULL,
  sent_to_chat_id BIGINT,
  sent_to_username TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.am_accounts TO service_role;
ALTER TABLE public.am_accounts ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_am_accounts_unsent ON public.am_accounts (id) WHERE sent_to_chat_id IS NULL;

CREATE TABLE public.bot_owners (
  user_id BIGINT PRIMARY KEY,
  added_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.bot_owners TO service_role;
ALTER TABLE public.bot_owners ENABLE ROW LEVEL SECURITY;
INSERT INTO public.bot_owners (user_id) VALUES (6366171269);

CREATE TABLE public.bot_sellers (
  user_id BIGINT PRIMARY KEY,
  username TEXT,
  added_by BIGINT,
  added_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.bot_sellers TO service_role;
ALTER TABLE public.bot_sellers ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.seller_daily_usage (
  seller_id BIGINT NOT NULL,
  usage_date DATE NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::date,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (seller_id, usage_date)
);
GRANT ALL ON public.seller_daily_usage TO service_role;
ALTER TABLE public.seller_daily_usage ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.seller_abuse_log (
  id BIGSERIAL PRIMARY KEY,
  seller_id BIGINT NOT NULL,
  seller_username TEXT,
  attempted INTEGER NOT NULL,
  already_used INTEGER NOT NULL,
  limit_per_day INTEGER NOT NULL,
  command TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.seller_abuse_log TO service_role;
ALTER TABLE public.seller_abuse_log ENABLE ROW LEVEL SECURITY;
