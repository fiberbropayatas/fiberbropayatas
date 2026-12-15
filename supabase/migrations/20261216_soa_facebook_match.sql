-- Review before applying. This file is not applied by the pull request.
-- Apply 20261215b_soa_cron_batch.sql first, then this file. This file
-- replaces that cron function so each due bill also carries the Facebook
-- name used by the daily job and the Send SOA button.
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

create or replace function public.soa_customers_for_match(p_secret text)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.soa_secret_ok(p_secret) then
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

create or replace function public.soa_save_matches(p_secret text, p_rows jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  n integer := 0;
begin
  if not public.soa_secret_ok(p_secret) then
    raise exception 'Not allowed';
  end if;
  for item in select value from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb))
  loop
    n := n + 1;
    exit when n > 500;
    if coalesce(item->>'customerId', '') !~* '^[0-9a-f-]{36}$' then
      continue;
    end if;
    perform public.soa_save_match(
      (item->>'customerId')::uuid,
      coalesce(item->>'psid', ''),
      coalesce(item->>'threadKey', ''),
      coalesce(item->>'status', ''),
      p_secret
    );
  end loop;
end;
$$;

create or replace function public.soa_due_today(
  p_secret text,
  p_limit integer default 40,
  p_after text default ''
)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 40), 1), 40);
  v_after text := left(coalesce(p_after, ''), 40);
  v_today date := (timezone('Asia/Manila', now()))::date;
begin
  if not public.soa_secret_ok(p_secret) then
    raise exception 'Not allowed';
  end if;
  return coalesce((
    select json_agg(row_to_json(item) order by item.bill_number)
    from (
      select i.id, i.customer_id, i.bill_number, i.amount, i.due_date, i.period, i.previous_balance, i.status,
             c.name, c.address, c.area, c.account_number, c.plan, c.plan_speed,
             c.due_date_number, c.facebook_name, c.fb_account, c.messenger_psid, c.messenger_match
      from public.invoices i
      join public.customers c on c.id = i.customer_id
      where i.invoice_kind = 'monthly'
        and i.status in ('unpaid', 'pending')
        and i.due_date is not null
        and i.bill_number is not null
        and (i.due_date - 10) = v_today
        and (v_after = '' or i.bill_number > v_after)
        and not exists (
          select 1 from public.soa_sends s
          where s.invoice_id = i.id
            and (
              s.status in ('sending', 'sent')
              or (s.sent_at at time zone 'Asia/Manila')::date = v_today
            )
        )
      order by i.bill_number
      limit v_limit
    ) item
  ), '[]'::json);
end;
$$;

create or replace function public.soa_invoice_for_send(p_invoice uuid)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  inv public.invoices%rowtype;
  cust public.customers%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Not allowed';
  end if;
  select * into inv from public.invoices where id = p_invoice;
  if inv.id is null then
    return null;
  end if;
  select * into cust from public.customers where id = inv.customer_id;
  return json_build_object(
    'id', inv.id,
    'customer_id', inv.customer_id,
    'bill_number', inv.bill_number,
    'amount', inv.amount,
    'due_date', inv.due_date,
    'period', inv.period,
    'name', cust.name,
    'address', cust.address,
    'area', cust.area,
    'account_number', cust.account_number,
    'plan', cust.plan,
    'plan_speed', cust.plan_speed,
    'previous_balance', inv.previous_balance,
    'status', inv.status,
    'due_date_number', cust.due_date_number,
    'facebook_name', cust.facebook_name,
    'fb_account', cust.fb_account,
    'messenger_psid', cust.messenger_psid,
    'messenger_match', cust.messenger_match,
    'already_sent', exists (
      select 1 from public.soa_sends s
      where s.invoice_id = inv.id and s.status = 'sent'
    )
  );
end;
$$;

revoke all on function public.soa_customers_for_match(text) from public;
revoke all on function public.soa_save_matches(text, jsonb) from public;
grant execute on function public.soa_customers_for_match(text) to anon, authenticated;
grant execute on function public.soa_save_matches(text, jsonb) to anon, authenticated;
grant execute on function public.soa_due_today(text, integer, text) to anon, authenticated;
grant execute on function public.soa_invoice_for_send(uuid) to authenticated;
