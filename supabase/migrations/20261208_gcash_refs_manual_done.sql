-- Unprocessed Payments: an admin can mark a GCash ref done without
-- touching gcash_refs.status (that column is already 'processed' on every row).
-- Existing rows stay null. No backfill.

alter table public.gcash_refs
  add column if not exists manual_done_at timestamptz,
  add column if not exists manual_done_by text;

comment on column public.gcash_refs.manual_done_at is
  'When an admin marked this ref done on Unprocessed Payments. Null means not marked.';
comment on column public.gcash_refs.manual_done_by is
  'Email of the admin who marked this ref done.';

-- Writes stay on the existing gcash_refs_admin_all policy:
-- for all to authenticated using (is_admin()) with check (is_admin()).
-- No new grants. Anon still has no access.

-- Live updates for the Unprocessed Payments page. virtual_logbook is left
-- out because its rows carry image_base64.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'gcash_refs'
  ) then
    alter publication supabase_realtime add table public.gcash_refs;
  end if;
end $$;
