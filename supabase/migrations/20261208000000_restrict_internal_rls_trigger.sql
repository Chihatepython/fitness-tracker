-- This SECURITY DEFINER event-trigger function is for DDL, not the public API.
-- Trigger execution remains intact; only direct execution privileges are removed.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
