-- Review before applying. This file is not applied by the pull request.
-- Lets Messenger matching store the method in customers.messenger_match
-- and returns Facebook names for the Match Messenger IDs button.

alter table public.customers drop constraint if exists customers_messenger_match_chk;
alter table public.customers add constraint customers_messenger_match_chk
  check (messenger_match is null or messenger_match in (
    'matched', 'duplicate', 'unmatched',
    'stored_psid', 'facebook_name', 'customer_name', 'ambiguous', 'no_match'
  ));

create or replace function public.soa_save_match(
  p_customer uuid,
  p_psid text,
  p_thread text,
  p_status text,
  p_secret text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() and not public.soa_secret_ok(p_secret) then
    raise exception 'Not allowed';
  end if;
  if p_status not in (
    'matched', 'duplicate', 'unmatched',
    'stored_psid', 'facebook_name', 'customer_name', 'ambiguous', 'no_match'
  ) then
    raise exception 'Invalid match';
  end if;
  update public.customers
  set messenger_psid = case
        when p_status in ('matched', 'stored_psid', 'facebook_name', 'customer_name')
          then left(coalesce(p_psid, ''), 40)
        else null
      end,
      messenger_thread_key = case
        when p_status in ('matched', 'stored_psid', 'facebook_name', 'customer_name')
          then left(coalesce(p_thread, ''), 40)
        else null
      end,
      messenger_match = p_status
  where id = p_customer;
end;
$$;

create or replace function public.soa_match_customers()
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Not allowed';
  end if;
  return coalesce((
    select json_agg(json_build_object(
      'id', c.id,
      'name', c.name,
      'facebook_name', c.facebook_name,
      'fb_account', c.fb_account,
      'messenger', c.messenger,
      'messenger_psid', c.messenger_psid,
      'messenger_thread_key', c.messenger_thread_key
    ))
    from public.customers c
    where c.stage = 'active'
  ), '[]'::json);
end;
$$;
