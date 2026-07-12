
-- bot_settings: single-row config
CREATE TABLE public.bot_settings (
  id int PRIMARY KEY DEFAULT 1,
  mode text NOT NULL DEFAULT 'sale',
  free_channel text NOT NULL DEFAULT '@ampremiumfre',
  free_accounts_min int NOT NULL DEFAULT 2,
  free_accounts_max int NOT NULL DEFAULT 4,
  free_daily_limit int NOT NULL DEFAULT 12,
  free_instructions text NOT NULL DEFAULT E'📌 <b>Cara Pakai Akun AM Free</b>\n\n1. Klik tombol Verifikasi Akun di atas.\n2. Login ke aplikasi Alight Motion pakai email tersebut.\n3. Buka link generator.email → klik email verifikasi dari Alight Motion → klik link Verify.\n4. Selesai! Akun siap dipakai.\n\n⚠️ Akun bersama, jangan ganti password. Kalau bermasalah, tunggu jatah besok ya.',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bot_settings_single_row CHECK (id = 1),
  CONSTRAINT bot_settings_mode_check CHECK (mode IN ('free','sale')),
  CONSTRAINT bot_settings_range_check CHECK (free_accounts_min > 0 AND free_accounts_max >= free_accounts_min)
);
GRANT ALL ON public.bot_settings TO service_role;
ALTER TABLE public.bot_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service only" ON public.bot_settings FOR ALL USING (false) WITH CHECK (false);
INSERT INTO public.bot_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- free_redeem_codes
CREATE TABLE public.free_redeem_codes (
  code text PRIMARY KEY,
  user_id bigint NOT NULL,
  username text,
  accounts_to_give int NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 minutes'),
  redeemed_at timestamptz
);
CREATE INDEX free_redeem_codes_user_pending_idx ON public.free_redeem_codes (user_id) WHERE redeemed_at IS NULL;
GRANT ALL ON public.free_redeem_codes TO service_role;
ALTER TABLE public.free_redeem_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service only" ON public.free_redeem_codes FOR ALL USING (false) WITH CHECK (false);

-- free_daily_claims
CREATE TABLE public.free_daily_claims (
  usage_date date NOT NULL,
  user_id bigint NOT NULL,
  username text,
  accounts_given int NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (usage_date, user_id)
);
GRANT ALL ON public.free_daily_claims TO service_role;
ALTER TABLE public.free_daily_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service only" ON public.free_daily_claims FOR ALL USING (false) WITH CHECK (false);
