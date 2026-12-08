-- Manual Done marks for Unprocessed Payments. This does not change gcash_refs.

create table if not exists public.messenger_payment_done (
  id uuid primary key default gen_random_uuid(),
  thread_key text not null,
  message_id text not null,
  done_at timestamptz not null default now(),
  done_by text,
  unique (thread_key, message_id)
);

alter table public.messenger_payment_done enable row level security;

revoke all on table public.messenger_payment_done from public, anon;
grant select, insert, delete on public.messenger_payment_done to authenticated;

drop policy if exists messenger_payment_done_admin_all on public.messenger_payment_done;
create policy messenger_payment_done_admin_all on public.messenger_payment_done
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messenger_payment_done'
  ) then
    alter publication supabase_realtime add table public.messenger_payment_done;
  end if;
end $$;
