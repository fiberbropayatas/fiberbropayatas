-- Review before applying. This file is not applied by the pull request.
-- Existing invoice bill numbers are left as they are. Nothing is deleted.
-- Customer Messenger sending stays off until SOA_SEND_MODE is changed.

create extension if not exists pgcrypto with schema extensions;

alter table public.customers add column if not exists messenger_psid text;
alter table public.customers add column if not exists messenger_thread_key text;
alter table public.customers add column if not exists messenger_match text;
alter table public.customers drop constraint if exists customers_messenger_match_chk;
alter table public.customers add constraint customers_messenger_match_chk
  check (messenger_match is null or messenger_match in ('matched', 'duplicate', 'unmatched'));

create table if not exists public.soa_links (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.soa_sends (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  bill_number text,
  psid text,
  mode text not null,
  status text not null,
  graph_code text,
  graph_message text,
  sent_at timestamptz not null default now()
);

create unique index if not exists soa_sends_one_delivery
  on public.soa_sends (invoice_id)
  where status in ('sending', 'sent');

create table if not exists public.soa_cron_guard (
  id integer primary key default 1 check (id = 1),
  secret_hash text not null
);

alter table public.soa_links enable row level security;
alter table public.soa_sends enable row level security;
alter table public.soa_cron_guard enable row level security;
revoke all on table public.soa_links from public, anon, authenticated;
revoke all on table public.soa_sends from public, anon, authenticated;
revoke all on table public.soa_cron_guard from public, anon, authenticated;
grant select on table public.soa_sends to authenticated;

drop policy if exists soa_sends_admin_read on public.soa_sends;
create policy soa_sends_admin_read on public.soa_sends
  for select to authenticated
  using (public.is_admin());

-- Digits-only numbers for new bills: YYYYMMDD of the invoice date
-- (due date minus 10) plus a 6-digit sequence. The sequence continues
-- from FBROPAY-BILL numbers and from numbers already in the new shape.
-- The old zero-argument function is dropped only after the job no longer calls it.
create or replace function public.next_bill_number(p_invoice_date date)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  n bigint;
begin
  perform pg_advisory_xact_lock(hashtext('fiberbro_bill_number'));
  select coalesce(max(seq), 0) + 1 into n
  from (
    select substring(bill_number from '([0-9]+)$')::bigint as seq
    from public.invoices
    where bill_number ~ '^FBROPAY-BILL[0-9]+$'
    union all
    select right(bill_number, 6)::bigint
    from public.invoices
    where bill_number ~ '^[0-9]{14}$'
  ) numbers;
  return to_char(p_invoice_date, 'YYYYMMDD') || lpad(n::text, 6, '0');
end;
$$;

create or replace function public.generate_upcoming_bills_job()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cust record; v_step integer; v_due_on date; v_period_key text; v_label text;
  v_prev_bal numeric; v_inserted integer := 0; v_fee numeric;
begin
  for v_cust in
    select c.id, c.due_date_number, c.installation_date, c.monthly_bill, c.price
    from public.customers c
    where c.stage = 'active'
      and lower(trim(coalesce(c.account_status, ''))) <> 'disconnected'
  loop
    for v_step in 0..1 loop
      v_due_on := public.clamp_due_date(
        extract(year from (current_date + make_interval(months => v_step)))::integer,
        extract(month from (current_date + make_interval(months => v_step)))::integer,
        coalesce(v_cust.due_date_number, extract(day from v_cust.installation_date)::integer, 1));
      if current_date < v_due_on - 10 or current_date > v_due_on + 5 then continue; end if;
      v_period_key := to_char(v_due_on, 'YYYY-MM');
      v_label := to_char(v_due_on, 'Mon_YYYY');
      if exists (select 1 from public.invoices i where i.customer_id = v_cust.id
          and i.period = v_period_key and i.invoice_kind = 'monthly') then continue; end if;
      v_fee := coalesce(v_cust.monthly_bill, v_cust.price, 0);
      if v_fee <= 0 then continue; end if;
      select coalesce((
        select greatest(
          i.previous_balance - greatest(coalesce(paid.total, 0) - i.amount, 0),
          0
        )
        from public.invoices i
        left join (
          select p.invoice_id, sum(p.amount) as total
          from public.payments p
          where p.status = 'confirmed'
          group by p.invoice_id
        ) paid on paid.invoice_id = i.id
        where i.customer_id = v_cust.id
          and i.invoice_kind = 'monthly'
          and i.status in ('unpaid', 'pending')
          and i.period < v_period_key
        order by i.period desc
        limit 1
      ), 0) into v_prev_bal;
      insert into public.invoices (
        customer_id, period, period_label, bill_number, amount, previous_balance,
        due_date, status, created_by, invoice_kind
      ) values (
        v_cust.id, v_period_key, v_label, public.next_bill_number(v_due_on - 10), v_fee, v_prev_bal,
        v_due_on, 'unpaid', 'auto', 'monthly'
      );
      v_inserted := v_inserted + 1;
    end loop;
  end loop;
  return v_inserted;
end;
$$;

drop function if exists public.next_bill_number();

create or replace function public.soa_secret_ok(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1 from public.soa_cron_guard g
    where g.id = 1
      and g.secret_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex')
      and length(coalesce(p_secret, '')) >= 16
  );
$$;

create or replace function public.soa_by_token(p_token text)
returns json
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  link public.soa_links%rowtype;
  inv public.invoices%rowtype;
  cust public.customers%rowtype;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    return null;
  end if;
  select * into link
  from public.soa_links
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and expires_at > now()
  limit 1;
  if link.id is null then
    return null;
  end if;
  select * into inv from public.invoices where id = link.invoice_id;
  if inv.id is null then
    return null;
  end if;
  select * into cust from public.customers where id = inv.customer_id;
  return json_build_object(
    'customer', json_build_object(
      'name', cust.name,
      'account_number', cust.account_number,
      'address', cust.address,
      'area', cust.area,
      'plan_speed', cust.plan_speed,
      'plan', cust.plan,
      'due_date_number', cust.due_date_number
    ),
    'invoice', json_build_object(
      'id', inv.id,
      'period', inv.period,
      'due_date', inv.due_date,
      'amount', inv.amount,
      'previous_balance', inv.previous_balance,
      'bill_number', inv.bill_number,
      'status', inv.status
    )
  );
end;
$$;

create or replace function public.issue_soa_token(p_invoice uuid, p_secret text default null)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  raw text;
begin
  if not public.is_admin() and not public.soa_secret_ok(p_secret) then
    raise exception 'Not allowed';
  end if;
  if not exists (select 1 from public.invoices where id = p_invoice) then
    raise exception 'Bill not found';
  end if;
  raw := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.soa_links (invoice_id, token_hash, expires_at)
  values (p_invoice, encode(extensions.digest(raw, 'sha256'), 'hex'), now() + interval '45 days');
  return raw;
end;
$$;

create or replace function public.soa_begin_send(
  p_invoice uuid,
  p_bill text,
  p_psid text,
  p_mode text,
  p_secret text default null
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
begin
  if not public.is_admin() and not public.soa_secret_ok(p_secret) then
    raise exception 'Not allowed';
  end if;
  if exists (
    select 1 from public.soa_sends
    where invoice_id = p_invoice and status in ('sending', 'sent')
  ) then
    return json_build_object('ok', false, 'status', 'already_sent');
  end if;
  insert into public.soa_sends (invoice_id, bill_number, psid, mode, status)
  values (p_invoice, left(coalesce(p_bill, ''), 40), left(coalesce(p_psid, ''), 40), left(coalesce(p_mode, 'off'), 20), 'sending')
  returning id into new_id;
  return json_build_object('ok', true, 'id', new_id);
exception
  when unique_violation then
    return json_build_object('ok', false, 'status', 'already_sent');
end;
$$;

create or replace function public.soa_finish_send(
  p_id uuid,
  p_status text,
  p_code text,
  p_message text,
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
  if p_status not in ('sent', 'graph_error', 'outside_24h') then
    raise exception 'Invalid status';
  end if;
  update public.soa_sends
  set status = p_status,
      graph_code = left(coalesce(p_code, ''), 40),
      graph_message = left(coalesce(p_message, ''), 300),
      sent_at = now()
  where id = p_id and status = 'sending';
end;
$$;

create or replace function public.soa_log_attempt(
  p_invoice uuid,
  p_bill text,
  p_psid text,
  p_mode text,
  p_status text,
  p_message text,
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
  if p_status in ('sending', 'sent') then
    raise exception 'Use the send claim for a real send';
  end if;
  insert into public.soa_sends (invoice_id, bill_number, psid, mode, status, graph_message)
  values (
    p_invoice,
    left(coalesce(p_bill, ''), 40),
    left(coalesce(p_psid, ''), 40),
    left(coalesce(p_mode, 'off'), 20),
    left(coalesce(p_status, 'off'), 40),
    left(coalesce(p_message, ''), 300)
  );
end;
$$;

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
  if p_status not in ('matched', 'duplicate', 'unmatched') then
    raise exception 'Invalid match';
  end if;
  update public.customers
  set messenger_psid = case when p_status = 'matched' then left(coalesce(p_psid, ''), 40) else null end,
      messenger_thread_key = case when p_status = 'matched' then left(coalesce(p_thread, ''), 40) else null end,
      messenger_match = p_status
  where id = p_customer;
end;
$$;

create or replace function public.soa_due_today(p_secret text)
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
    select json_agg(row_to_json(item))
    from (
      select i.id, i.bill_number, i.amount, i.due_date, i.period, i.previous_balance, i.status,
             c.name, c.address, c.area, c.account_number, c.plan, c.plan_speed,
             c.due_date_number, c.messenger_psid, c.messenger_match
      from public.invoices i
      join public.customers c on c.id = i.customer_id
      where i.invoice_kind = 'monthly'
        and i.status in ('unpaid', 'pending')
        and i.due_date is not null
        and (i.due_date - 10) = (timezone('Asia/Manila', now()))::date
        and not exists (
          select 1 from public.soa_sends s
          where s.invoice_id = i.id and s.status = 'sent'
        )
      order by i.bill_number
      limit 20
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
    'messenger_psid', cust.messenger_psid,
    'messenger_match', cust.messenger_match,
    'already_sent', exists (
      select 1 from public.soa_sends s
      where s.invoice_id = inv.id and s.status = 'sent'
    )
  );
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
    select json_agg(json_build_object('id', c.id, 'messenger', c.messenger))
    from public.customers c
    where c.stage = 'active'
      and c.messenger is not null
      and btrim(c.messenger) <> ''
  ), '[]'::json);
end;
$$;

create or replace function public.soa_guarded_generate(p_secret text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.soa_secret_ok(p_secret) then
    raise exception 'Not allowed';
  end if;
  return public.generate_upcoming_bills_job();
end;
$$;

revoke all on function public.next_bill_number(date) from public;
revoke all on function public.soa_secret_ok(text) from public;
revoke all on function public.soa_by_token(text) from public;
revoke all on function public.issue_soa_token(uuid, text) from public;
revoke all on function public.soa_begin_send(uuid, text, text, text, text) from public;
revoke all on function public.soa_finish_send(uuid, text, text, text, text) from public;
revoke all on function public.soa_log_attempt(uuid, text, text, text, text, text, text) from public;
revoke all on function public.soa_save_match(uuid, text, text, text, text) from public;
revoke all on function public.soa_due_today(text) from public;
revoke all on function public.soa_invoice_for_send(uuid) from public;
revoke all on function public.soa_match_customers() from public;
revoke all on function public.soa_guarded_generate(text) from public;

grant execute on function public.soa_by_token(text) to anon, authenticated;
grant execute on function public.issue_soa_token(uuid, text) to anon, authenticated;
grant execute on function public.soa_begin_send(uuid, text, text, text, text) to anon, authenticated;
grant execute on function public.soa_finish_send(uuid, text, text, text, text) to anon, authenticated;
grant execute on function public.soa_log_attempt(uuid, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.soa_save_match(uuid, text, text, text, text) to anon, authenticated;
grant execute on function public.soa_due_today(text) to anon, authenticated;
grant execute on function public.soa_invoice_for_send(uuid) to authenticated;
grant execute on function public.soa_match_customers() to authenticated;
grant execute on function public.soa_guarded_generate(text) to anon, authenticated;
