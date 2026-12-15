-- Review before applying. This file is not applied by the pull request.
-- Match Messenger IDs reads every Page conversation into this table,
-- one page per request, then soa_finalize_messenger_match writes every
-- customer in one statement. A stored messenger_psid is never changed.

create table if not exists public.soa_messenger_people (
  psid text primary key,
  display_name text not null default '',
  folded_name text not null default '',
  thread_link text not null default '',
  thread_key text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.soa_messenger_people enable row level security;
revoke all on table public.soa_messenger_people from public, anon, authenticated;

create or replace function public.soa_fold_name(p_value text)
returns text
language sql
immutable
as $$
  select btrim(regexp_replace(
    regexp_replace(
      normalize(lower(btrim(coalesce(p_value, ''))), nfd),
      '[' || chr(768) || '-' || chr(879) || ']',
      '',
      'g'
    ),
    '[[:space:]]+',
    ' ',
    'g'
  ));
$$;

revoke all on function public.soa_fold_name(text) from public, anon, authenticated;

create or replace function public.soa_stage_messenger_people(p_rows jsonb, p_reset boolean default false)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Not allowed';
  end if;
  if coalesce(p_reset, false) then
    delete from public.soa_messenger_people;
  end if;
  insert into public.soa_messenger_people (psid, display_name, folded_name, thread_link, thread_key)
  select left(item->>'psid', 40),
         left(coalesce(item->>'name', ''), 200),
         left(coalesce(item->>'folded_name', ''), 200),
         left(coalesce(item->>'thread_link', ''), 500),
         left(coalesce(item->>'thread_key', ''), 40)
  from (
    select value as item
    from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb))
    limit 500
  ) rows
  where coalesce(rows.item->>'psid', '') ~ '^[0-9]{5,40}$'
    and rows.item->>'psid' <> '721922910999905'
  on conflict (psid) do update
    set display_name = excluded.display_name,
        folded_name = excluded.folded_name,
        thread_link = excluded.thread_link,
        thread_key = excluded.thread_key,
        updated_at = now();
  get diagnostics n = row_count;
  return n;
end;
$$;

create or replace function public.soa_finalize_messenger_match()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  result json;
begin
  if not public.is_admin() then
    raise exception 'Not allowed';
  end if;
  with keyed as (
    select c.id,
           btrim(coalesce(c.messenger_psid, '')) as stored_psid,
           btrim(coalesce(c.messenger_thread_key, '')) as stored_thread,
           case
             when btrim(coalesce(c.facebook_name, '')) <> '' then 'facebook_name'
             when btrim(coalesce(c.fb_account, '')) <> '' then 'facebook_name'
             when public.soa_fold_name(c.name) <> '' then 'customer_name'
             else ''
           end as method,
           case
             when btrim(coalesce(c.facebook_name, '')) <> '' then public.soa_fold_name(c.facebook_name)
             when btrim(coalesce(c.fb_account, '')) <> '' then public.soa_fold_name(c.fb_account)
             else public.soa_fold_name(c.name)
           end as match_key
    from public.customers c
    where c.stage is distinct from 'archived'
  ),
  key_counts as (
    select method, match_key, count(*) as n
    from keyed
    where method <> '' and match_key <> ''
    group by method, match_key
  ),
  people as (
    select public.soa_fold_name(display_name) as folded_name,
           count(distinct psid) as n,
           (array_agg(psid order by psid))[1] as psid,
           (array_agg(thread_key order by (thread_key = ''), psid))[1] as thread_key
    from public.soa_messenger_people
    where psid <> '721922910999905'
      and public.soa_fold_name(display_name) <> ''
    group by public.soa_fold_name(display_name)
  ),
  decided as (
    select k.id,
           case
             when k.stored_psid <> '' then 'stored_psid'
             when k.method = '' or k.match_key = '' then 'unmatched'
             when coalesce(kc.n, 0) = 1 and coalesce(p.n, 0) = 1 then 'matched'
             when coalesce(kc.n, 0) > 1 or coalesce(p.n, 0) > 1 then 'duplicate'
             else 'unmatched'
           end as status,
           case
             when coalesce(kc.n, 0) = 1 and coalesce(p.n, 0) = 1 then left(coalesce(p.psid, ''), 40)
             else ''
           end as psid,
           case
             when coalesce(kc.n, 0) = 1 and coalesce(p.n, 0) = 1 then left(coalesce(p.thread_key, ''), 40)
             else ''
           end as thread_key
    from keyed k
    left join key_counts kc
      on kc.method = k.method and kc.match_key = k.match_key
    left join people p
      on p.folded_name = k.match_key
  ),
  updated as (
    update public.customers c
    set messenger_psid = case when d.status = 'matched' then nullif(d.psid, '') else null end,
        messenger_thread_key = case when d.status = 'matched' then nullif(d.thread_key, '') else null end,
        messenger_match = case
          when d.status = 'matched' then 'matched'
          when d.status = 'duplicate' then 'duplicate'
          else 'unmatched'
        end
    from decided d
    where c.id = d.id
      and d.status <> 'stored_psid'
    returning c.id
  )
  select json_build_object(
    'matched', count(*) filter (where d.status = 'matched'),
    'duplicate', count(*) filter (where d.status = 'duplicate'),
    'ambiguous', count(*) filter (where d.status = 'duplicate'),
    'unmatched', count(*) filter (where d.status = 'unmatched'),
    'no_match', count(*) filter (where d.status = 'unmatched'),
    'stored_psid', count(*) filter (where d.status = 'stored_psid'),
    'updated', (select count(*) from updated)
  )
  into result
  from decided d;
  return coalesce(result, '{}'::json);
end;
$$;

revoke all on function public.soa_stage_messenger_people(jsonb, boolean) from public, anon;
revoke all on function public.soa_finalize_messenger_match() from public, anon;
grant execute on function public.soa_stage_messenger_people(jsonb, boolean) to authenticated;
grant execute on function public.soa_finalize_messenger_match() to authenticated;
