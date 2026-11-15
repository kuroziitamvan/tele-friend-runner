CREATE TABLE IF NOT EXISTS public.gift_prize_inventory (
  prize TEXT PRIMARY KEY,
  claimed_at TIMESTAMPTZ
);

INSERT INTO public.gift_prize_inventory (prize) VALUES
  ('Canva Premium'),
  ('Alight Motion Premium'),
  ('30 Akun'),
  ('Reseller')
ON CONFLICT (prize) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.gift_prize_claims (
  prize TEXT PRIMARY KEY REFERENCES public.gift_prize_inventory(prize),
  device_id TEXT NOT NULL UNIQUE,
  ip_hash TEXT NOT NULL UNIQUE,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.gift_prize_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gift_prize_claims ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.claim_random_gift(p_device_id TEXT, p_ip_hash TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prize TEXT;
BEGIN
  IF p_device_id IS NULL OR length(p_device_id) < 16 OR p_ip_hash IS NULL OR length(p_ip_hash) < 32 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_request');
  END IF;

  IF EXISTS (SELECT 1 FROM public.gift_prize_claims WHERE device_id = p_device_id OR ip_hash = p_ip_hash) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'already_claimed');
  END IF;

  SELECT prize INTO v_prize
  FROM public.gift_prize_inventory
  WHERE claimed_at IS NULL
  ORDER BY random()
  FOR UPDATE SKIP LOCKED
  LIMIT 1;

  IF v_prize IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'sold_out');
  END IF;

  UPDATE public.gift_prize_inventory SET claimed_at = now() WHERE prize = v_prize;

  INSERT INTO public.gift_prize_claims (prize, device_id, ip_hash)
  VALUES (v_prize, p_device_id, p_ip_hash);

  RETURN jsonb_build_object('ok', true, 'prize', v_prize);
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('ok', false, 'reason', 'already_claimed');
END;
$$;

REVOKE ALL ON FUNCTION public.claim_random_gift(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_random_gift(TEXT, TEXT) TO service_role;
GRANT ALL ON public.gift_prize_inventory, public.gift_prize_claims TO service_role;
