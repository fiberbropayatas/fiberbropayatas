-- Customer intake steps. Do not apply from the site.
-- Adds flags for legit and MikroTik encoding, a PPPoE password the admin can copy,
-- and a rejection log. Does not delete billed or active customers.

alter table public.customers add column if not exists intake_validated_at timestamptz;
alter table public.customers add column if not exists intake_validated_by text;
alter table public.customers add column if not exists mikrotik_encoded_at timestamptz;
alter table public.customers add column if not exists mikrotik_encoded_by text;
alter table public.customers add column if not exists pppoe_password text;

create table if not exists public.customer_rejections (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid,
  customer_name text,
  account_number text,
  reason text not null,
  rejected_by text,
  rejected_at timestamptz not null default now()
);

create or replace function public.customer_mark_legit(p_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := coalesce(nullif(auth.jwt() ->> 'email', ''), 'system');
begin
  if not public.is_admin() then
    raise exception 'Only an admin can validate an inquiry.';
  end if;
  update public.customers c
  set intake_validated_at = coalesce(c.intake_validated_at, now()),
      intake_validated_by = coalesce(c.intake_validated_by, v_email)
  where c.id = p_id;
  if not found then
    raise exception 'Customer not found.';
  end if;
  return json_build_object('ok', true);
end;
$$;

create or replace function public.customer_drop_inquiry(p_id uuid, p_reason text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cust public.customers%rowtype;
  v_email text := coalesce(nullif(auth.jwt() ->> 'email', ''), 'system');
begin
  if not public.is_admin() then
    raise exception 'Only an admin can delete an inquiry.';
  end if;
  if nullif(btrim(p_reason), '') is null then
    raise exception 'A reason is required.';
  end if;
  select * into v_cust from public.customers c where c.id = p_id;
  if v_cust.id is null then
    raise exception 'Customer not found.';
  end if;
  if v_cust.stage is distinct from 'inquiry' then
    raise exception 'Only an inquiry that was never billed can be deleted.';
  end if;
  if exists (select 1 from public.invoices i where i.customer_id = p_id)
     or exists (select 1 from public.payments p where p.customer_id = p_id) then
    raise exception 'Only an inquiry that was never billed can be deleted.';
  end if;
  insert into public.customer_rejections (customer_id, customer_name, account_number, reason, rejected_by)
  values (v_cust.id, v_cust.name, v_cust.account_number, btrim(p_reason), v_email);
  delete from public.customers c where c.id = p_id and c.stage = 'inquiry';
  return json_build_object('ok', true);
end;
$$;

create or replace function public.customer_prepare_pppoe(p_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user text;
  v_pass text;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can open PPPoE credentials.';
  end if;
  select c.pppoe, c.pppoe_password into v_user, v_pass
  from public.customers c where c.id = p_id;
  if not found then
    raise exception 'Customer not found.';
  end if;
  if nullif(btrim(v_pass), '') is null then
    v_pass := substring(encode(extensions.gen_random_bytes(8), 'hex') from 1 for 10);
    update public.customers c set pppoe_password = v_pass where c.id = p_id and c.pppoe_password is null;
  end if;
  return json_build_object('ok', true, 'pppoe', v_user, 'pppoe_password', v_pass);
end;
$$;

create or replace function public.customer_mark_encoded(p_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cust public.customers%rowtype;
  v_email text := coalesce(nullif(auth.jwt() ->> 'email', ''), 'system');
begin
  if not public.is_admin() then
    raise exception 'Only an admin can mark MikroTik encoding.';
  end if;
  select * into v_cust from public.customers c where c.id = p_id;
  if v_cust.id is null then
    raise exception 'Customer not found.';
  end if;
  if v_cust.investor_id is null then
    raise exception 'Assign an investor first.';
  end if;
  if v_cust.stage = 'inquiry' then
    raise exception 'Validate this inquiry and assign an investor first.';
  end if;
  update public.customers c
  set stage = case when c.stage = 'active' then c.stage else 'encoded' end,
      mikrotik_encoded_at = coalesce(c.mikrotik_encoded_at, now()),
      mikrotik_encoded_by = coalesce(c.mikrotik_encoded_by, v_email)
  where c.id = p_id;
  return json_build_object('ok', true);
end;
$$;

create or replace function public.customer_push_masterlist(p_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cust public.customers%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can put a customer on the masterlist.';
  end if;
  select * into v_cust from public.customers c where c.id = p_id;
  if v_cust.id is null then
    raise exception 'Customer not found.';
  end if;
  if v_cust.stage = 'active' then
    return json_build_object('ok', true, 'already', true);
  end if;
  if v_cust.investor_id is null then
    raise exception 'Assign an investor first.';
  end if;
  if v_cust.stage is distinct from 'encoded' then
    raise exception 'Encode this customer in MikroTik first.';
  end if;
  if v_cust.installation_status is distinct from 'Done' then
    raise exception 'Wait for the technician to finish the installation.';
  end if;
  update public.customers c set stage = 'active' where c.id = p_id;
  return json_build_object('ok', true);
end;
$$;

-- Technician install saves the field work. It no longer marks the customer active.
create or replace function public.complete_installation(
  p_ticket uuid,
  p_lp text,
  p_nap text,
  p_port text,
  p_modem_serial text,
  p_pay_method text,
  p_pay_amount numeric,
  p_pay_ref text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tix public.ops_tickets%rowtype;
  v_cust public.customers%rowtype;
  v_pppoe text;
  v_digits text;
  v_fee numeric;
  v_method text;
  v_inv uuid;
  v_period text;
begin
  if not public.ticket_visible_to_caller(p_ticket) then
    raise exception 'You cannot complete this installation.';
  end if;
  select * into v_tix from public.ops_tickets where id = p_ticket;
  if v_tix.id is null then
    raise exception 'Ticket not found.';
  end if;
  if v_tix.ticket_type is distinct from 'INSTALLATION' then
    raise exception 'This ticket is not an installation.';
  end if;
  if v_tix.customer_id is null then
    raise exception 'Assign a customer first.';
  end if;
  if v_tix.status = 'Closed - Resolved' then
    return json_build_object('ok', true, 'already', true, 'customer_id', v_tix.customer_id);
  end if;
  select * into v_cust from public.customers where id = v_tix.customer_id;
  if v_cust.investor_id is null then
    raise exception 'Assign an investor before completing the installation.';
  end if;

  if nullif(btrim(v_cust.pppoe), '') is not null then
    v_pppoe := btrim(v_cust.pppoe);
  else
    v_digits := nullif(right(regexp_replace(coalesce(v_cust.account_number, ''), '\D', '', 'g'), 6), '');
    if v_digits is not null then
      v_pppoe := 'fb' || v_digits;
    else
      v_pppoe := 'fb' || substring(encode(extensions.gen_random_bytes(3), 'hex') from 1 for 6);
    end if;
  end if;

  update public.customers
  set pppoe = v_pppoe,
      lp = coalesce(nullif(btrim(p_lp), ''), lp),
      nap = coalesce(nullif(btrim(p_nap), ''), nap),
      port = coalesce(nullif(btrim(p_port), ''), port),
      modem_serial = coalesce(nullif(btrim(p_modem_serial), ''), modem_serial),
      installation_date = coalesce(installation_date, current_date),
      installation_status = 'Done',
      installed_by = public.ops_actor()
  where id = v_cust.id;

  if nullif(btrim(p_modem_serial), '') is not null then
    update public.modems m
    set customer_id = v_cust.id,
        availability = 'In Used'
    where lower(m.serial) = lower(btrim(p_modem_serial));
    insert into public.modem_log (modem_id, action, customer_id, note, actor)
    select m.id, 'Assigned', v_cust.id, 'Installation ' || v_tix.ticket_no, public.ops_actor()
    from public.modems m
    where lower(m.serial) = lower(btrim(p_modem_serial));
  end if;

  v_method := lower(btrim(coalesce(p_pay_method, '')));
  if v_method not in ('gcash', 'cash') then
    v_method := '';
  end if;
  v_fee := p_pay_amount;
  if coalesce(v_fee, 0) <= 0 then
    select nullif(s.value, '')::numeric into v_fee
    from public.app_settings s
    where s.key = 'installation_fee';
  end if;
  if v_method <> '' and coalesce(v_fee, 0) > 0 then
    v_period := to_char(current_date, 'YYYY-MM');
    insert into public.invoices (customer_id, period, amount, due_date, status, notes, created_by, invoice_kind)
    values (v_cust.id, v_period, v_fee, current_date, 'unpaid', 'Installation fee', public.ops_actor(), 'installation')
    on conflict (customer_id, period, invoice_kind) do update
      set amount = excluded.amount
    returning id into v_inv;
    insert into public.payments (
      invoice_id, customer_id, amount, method, reference_no, status, source, notes
    ) values (
      v_inv, v_cust.id, v_fee, v_method, nullif(btrim(p_pay_ref), ''), 'confirmed', 'admin', 'Installation fee'
    );
  end if;

  update public.ops_tickets
  set status = 'Closed - Resolved',
      resolution = coalesce(resolution, 'Installed')
  where id = v_tix.id;

  return json_build_object('ok', true, 'customer_id', v_cust.id, 'pppoe', v_pppoe, 'amount', v_fee);
end;
$$;

alter table public.customer_rejections enable row level security;
revoke all on table public.customer_rejections from public, anon, authenticated;
grant select on public.customer_rejections to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'customer_rejections' and policyname = 'customer_rejections_admin_select'
  ) then
    create policy customer_rejections_admin_select on public.customer_rejections
      for select to authenticated
      using (public.is_admin());
  end if;
end $$;

revoke all on function public.customer_mark_legit(uuid) from public, anon, authenticated;
revoke all on function public.customer_drop_inquiry(uuid, text) from public, anon, authenticated;
revoke all on function public.customer_prepare_pppoe(uuid) from public, anon, authenticated;
revoke all on function public.customer_mark_encoded(uuid) from public, anon, authenticated;
revoke all on function public.customer_push_masterlist(uuid) from public, anon, authenticated;

grant execute on function public.customer_mark_legit(uuid) to authenticated;
grant execute on function public.customer_drop_inquiry(uuid, text) to authenticated;
grant execute on function public.customer_prepare_pppoe(uuid) to authenticated;
grant execute on function public.customer_mark_encoded(uuid) to authenticated;
grant execute on function public.customer_push_masterlist(uuid) to authenticated;
