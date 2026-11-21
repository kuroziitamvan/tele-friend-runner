-- Critical security fix: audit logs are server-only.
-- The webhook writes through supabaseAdmin (service role), which bypasses RLS.
ALTER TABLE public.bot_admin_audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.bot_admin_audit_logs FROM anon, authenticated;

-- Intentionally no client-facing policies: anon/authenticated users cannot
-- read, insert, update, or delete audit log records.
NOTIFY pgrst, 'reload schema';
