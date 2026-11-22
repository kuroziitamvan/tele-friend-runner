CREATE TABLE public.telegram_bot_runtime (
  id smallint PRIMARY KEY CHECK (id = 1),
  started_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
GRANT ALL ON public.telegram_bot_runtime TO service_role;
ALTER TABLE public.telegram_bot_runtime ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.telegram_bot_runtime IS 'Server-only singleton. Initialized on the first authenticated bio update. Deployments do not reset started_at; reset only by an intentional privileged update.';
