-- Review before applying. This file is not applied by the pull request.
-- Messenger webhook capture. A stored messenger_psid is never overwritten
-- with a different PSID. SOA documents and customer rows are not deleted.

alter table public.customers add column if not exists messenger_last_interaction_at timestamptz;
alter table public.customers add column if not exists messenger_consent boolean not null default false;

alter table public.soa_messenger_people add column if not exists last_interaction_at timestamptz;
alter table public.soa_messenger_people add column if not exists last_message_preview text not null default '';
alter table public.soa_messenger_people add column if not exists match_status text not null default '';

create or replace function public.messenger_capture_inbound(
  p_secret text,
  p_psid text,
  p_name text,
  p_text text,
  p_ref text,
  p_at timestamptz default now()
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_psid text := left(coalesce(p_psid, ''), 40);
  v_name text := left(coalesce(p_name, ''), 200);
  v_folded text := public.soa_fold_name(p_name);
  v_preview text := left(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'), 80);
  v_at timestamptz := coalesce(p_at, now());
  v_account text;
  v_customer public.customers%rowtype;
  v_hits integer := 0;
  v_status text := 'unmatched';
  v_decision text := 'skip';
begin
  if not public.soa_secret_ok(p_secret) then
    raise exception 'Not allowed';
  end if;
  if v_psid !~ '^[0-9]{5,40}$' or v_psid = '721922910999905' then
    return json_build_object('status', 'ignored');
  end if;

  insert into public.soa_messenger_people (psid, display_name, folded_name, last_interaction_at, last_message_preview, match_status, updated_at)
  values (v_psid, v_name, left(v_folded, 200), v_at, v_preview, 'seen', v_at)
  on conflict (psid) do update
    set display_name = case when excluded.display_name <> '' then excluded.display_name else public.soa_messenger_people.display_name end,
        folded_name = case when excluded.folded_name <> '' then excluded.folded_name else public.soa_messenger_people.folded_name end,
        last_interaction_at = excluded.last_interaction_at,
        last_message_preview = excluded.last_message_preview,
        updated_at = excluded.updated_at;

  select count(distinct upper(btrim(c.account_number))) into v_hits
  from (
    select distinct upper(btrim(value)) as candidate
    from unnest(
      regexp_split_to_array(
        upper(coalesce(p_text, '') || ' ' || coalesce(p_ref, '')),
        '[^A-Z0-9-]+'
      )
    ) as value
    where upper(btrim(value)) ~ '^FBRO[A-Z0-9-]{2,32}$'
       or btrim(value) ~ '^[0-9]{6,20}$'
       or (btrim(coalesce(p_ref, '')) <> '' and upper(btrim(coalesce(p_ref, ''))) = upper(btrim(value)))
  ) found
  join public.customers c on upper(btrim(c.account_number)) = found.candidate
  where c.stage is distinct from 'archived';

  if v_hits = 1 then
    select upper(btrim(c.account_number)) into v_account
    from (
      select distinct upper(btrim(value)) as candidate
      from unnest(
        regexp_split_to_array(
          upper(coalesce(p_text, '') || ' ' || coalesce(p_ref, '')),
          '[^A-Z0-9-]+'
        )
      ) as value
      where upper(btrim(value)) ~ '^FBRO[A-Z0-9-]{2,32}$'
         or btrim(value) ~ '^[0-9]{6,20}$'
         or (btrim(coalesce(p_ref, '')) <> '' and upper(btrim(coalesce(p_ref, ''))) = upper(btrim(value)))
    ) found
    join public.customers c on upper(btrim(c.account_number)) = found.candidate
    where c.stage is distinct from 'archived'
    limit 1;
    if v_account is not null then
      select * into v_customer from public.customers c
      where c.stage is distinct from 'archived'
        and upper(btrim(c.account_number)) = v_account;
      v_status := 'account_number';
    end if;
  end if;

  if v_customer.id is null and v_folded <> '' then
    select count(*) into v_hits
    from public.customers c
    where c.stage is distinct from 'archived'
      and public.soa_fold_name(coalesce(nullif(btrim(c.facebook_name), ''), c.fb_account)) = v_folded
      and public.soa_fold_name(coalesce(nullif(btrim(c.facebook_name), ''), c.fb_account)) <> '';
    if v_hits = 1 then
      select * into v_customer from public.customers c
      where c.stage is distinct from 'archived'
        and public.soa_fold_name(coalesce(nullif(btrim(c.facebook_name), ''), c.fb_account)) = v_folded;
      v_status := 'facebook_name';
    elsif v_hits > 1 then
      v_status := 'ambiguous';
    end if;
  end if;

  if v_customer.id is null then
    select * into v_customer from public.customers c
    where c.messenger_psid = v_psid
    limit 1;
    if v_customer.id is not null then
      v_status := 'stored_psid';
    end if;
  end if;

  if v_customer.id is not null then
    if coalesce(v_customer.messenger_psid, '') = '' then
      v_decision := 'save';
    elsif v_customer.messenger_psid = v_psid then
      v_decision := 'same';
    else
      v_decision := 'conflict';
      v_status := 'conflict';
    end if;
    if v_decision = 'save' or v_decision = 'same' then
      update public.customers
        set messenger_psid = v_psid,
            messenger_match = case
              when v_status = 'stored_psid' then coalesce(messenger_match, 'stored_psid')
              when v_status = 'facebook_name' then 'facebook_name'
              else 'matched'
            end,
            messenger_last_interaction_at = v_at
      where id = v_customer.id;
    end if;
  end if;

  update public.soa_messenger_people
    set match_status = v_status
  where psid = v_psid;

  return json_build_object('status', v_status, 'decision', v_decision);
end;
$$;

revoke all on function public.messenger_capture_inbound(text, text, text, text, text, timestamptz) from public;
grant execute on function public.messenger_capture_inbound(text, text, text, text, text, timestamptz) to anon, authenticated;
