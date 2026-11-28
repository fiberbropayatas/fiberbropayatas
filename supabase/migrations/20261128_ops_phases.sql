-- Phases A-E: permissions, audit, inventory, dispatch, receipts.
-- Idempotent. Does not drop customer data. Do not apply from the site.
-- Face kiosk and investor split tables are not rewritten.

create table if not exists public.perm_roles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists perm_roles_name_uidx on public.perm_roles (lower(name));

create table if not exists public.role_permissions (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.perm_roles (id) on delete cascade,
  module text not null,
  action text not null,
  unique (role_id, module, action)
);

create table if not exists public.user_permissions (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff (id) on delete cascade,
  module text not null,
  action text not null,
  allow boolean not null,
  unique (staff_id, module, action)
);

alter table public.staff add column if not exists perm_role_id uuid references public.perm_roles (id) on delete set null;

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor text not null,
  action text not null,
  table_name text not null,
  record_id text,
  old_data jsonb,
  new_data jsonb,
  at timestamptz not null default now()
);
create index if not exists audit_logs_at_idx on public.audit_logs (at desc);
create index if not exists audit_logs_table_idx on public.audit_logs (table_name, at desc);

create or replace function public.has_perm(p_module text, p_action text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_staff uuid;
  v_role uuid;
  v_allow boolean;
begin
  if public.is_admin() then
    return true;
  end if;
  select s.id, s.perm_role_id into v_staff, v_role
  from public.staff s
  where lower(s.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and s.active
  limit 1;
  if v_staff is null then
    return false;
  end if;
  select up.allow into v_allow
  from public.user_permissions up
  where up.staff_id = v_staff and up.module = p_module and up.action = p_action;
  if found then
    return v_allow;
  end if;
  if v_role is null then
    return false;
  end if;
  return exists (
    select 1 from public.role_permissions rp
    where rp.role_id = v_role and rp.module = p_module and rp.action = p_action
  );
end;
$$;

create or replace function public.my_view_perms()
returns text[]
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_all text[] := array[
    'customers','billing','payments','tickets','installations','payroll_dtr',
    'investors','network','inventory','reports','settings','users'
  ];
  v_mod text;
  v_out text[] := '{}';
begin
  if public.is_admin() then
    return v_all;
  end if;
  foreach v_mod in array v_all loop
    if public.has_perm(v_mod, 'view') then
      v_out := v_out || v_mod;
    end if;
  end loop;
  return v_out;
end;
$$;

create or replace function public.write_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_id text;
begin
  if tg_op = 'DELETE' then
    v_old := to_jsonb(old) - 'portal_pin_hash';
    v_id := old.id::text;
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old) - 'portal_pin_hash';
    v_new := to_jsonb(new) - 'portal_pin_hash';
    v_id := new.id::text;
  else
    v_new := to_jsonb(new) - 'portal_pin_hash';
    v_id := new.id::text;
  end if;
  insert into public.audit_logs (actor, action, table_name, record_id, old_data, new_data)
  values (
    coalesce(nullif(auth.jwt() ->> 'email', ''), 'system'),
    tg_op, tg_table_name, v_id, v_old, v_new
  );
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create or replace function public.audit_logs_block()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'Audit logs cannot be changed.';
end;
$$;

drop trigger if exists audit_logs_no_update on public.audit_logs;
create trigger audit_logs_no_update
  before update or delete on public.audit_logs
  for each row execute function public.audit_logs_block();

do $$
declare
  v_tbl text;
begin
  foreach v_tbl in array array['customers','payments','tickets','ops_tickets','attendance_punches','investor_splits']
  loop
    if to_regclass('public.' || v_tbl) is not null then
      execute format('drop trigger if exists %I on public.%I', v_tbl || '_audit', v_tbl);
      execute format(
        'create trigger %I after insert or update or delete on public.%I for each row execute function public.write_audit()',
        v_tbl || '_audit', v_tbl
      );
    end if;
  end loop;
end $$;

create or replace function public.save_perm_role(p_id uuid, p_name text, p_grants jsonb)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_item jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can edit roles.';
  end if;
  if p_id is null then
    insert into public.perm_roles (name) values (btrim(p_name)) returning id into v_id;
  else
    update public.perm_roles r set name = btrim(p_name) where r.id = p_id returning r.id into v_id;
  end if;
  delete from public.role_permissions rp where rp.role_id = v_id;
  for v_item in select * from jsonb_array_elements(coalesce(p_grants, '[]'::jsonb)) loop
    insert into public.role_permissions (role_id, module, action)
    values (v_id, v_item ->> 'module', v_item ->> 'action');
  end loop;
  return json_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.save_user_perm(p_staff uuid, p_module text, p_action text, p_allow boolean)
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can edit overrides.';
  end if;
  if p_allow is null then
    delete from public.user_permissions up
    where up.staff_id = p_staff and up.module = p_module and up.action = p_action;
  else
    insert into public.user_permissions (staff_id, module, action, allow)
    values (p_staff, p_module, p_action, p_allow)
    on conflict (staff_id, module, action) do update set allow = excluded.allow;
  end if;
  return json_build_object('ok', true);
end;
$$;

create or replace function public.assign_perm_role(p_staff uuid, p_role uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can assign a role.';
  end if;
  update public.staff s set perm_role_id = p_role where s.id = p_staff;
  return json_build_object('ok', true);
end;
$$;

-- Inventory
create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  category text,
  sku text not null,
  name text not null,
  uom text not null default 'pc',
  qty_available numeric(12, 2) not null default 0,
  qty_reserved numeric(12, 2) not null default 0,
  qty_issued numeric(12, 2) not null default 0,
  qty_damaged numeric(12, 2) not null default 0,
  min_level numeric(12, 2) not null default 0,
  price numeric(12, 2) not null default 0,
  location text,
  created_at timestamptz not null default now()
);
create unique index if not exists inventory_items_sku_uidx on public.inventory_items (lower(sku));

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items (id),
  kind text not null check (kind in (
    'stock_in','stock_out','transfer','adjust','return','damaged','lost','consumption','issue'
  )),
  qty numeric(12, 2) not null check (qty > 0),
  staff_id uuid references public.staff (id),
  ticket_id uuid,
  location text,
  note text,
  created_by text,
  created_at timestamptz not null default now()
);

create or replace function public.inventory_move(
  p_item uuid,
  p_kind text,
  p_qty numeric,
  p_staff uuid,
  p_ticket uuid,
  p_location text,
  p_note text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.inventory_items%rowtype;
begin
  if not (public.is_admin() or public.has_perm('inventory', 'create')) then
    raise exception 'Not allowed to move stock.';
  end if;
  if p_qty is null or p_qty <= 0 then
    raise exception 'Quantity must be more than zero.';
  end if;
  select * into v_row from public.inventory_items i where i.id = p_item for update;
  if v_row.id is null then
    raise exception 'Item not found.';
  end if;
  if p_kind = 'stock_in' then
    update public.inventory_items i set qty_available = i.qty_available + p_qty where i.id = p_item;
  elsif p_kind in ('stock_out', 'consumption', 'lost') then
    if v_row.qty_available < p_qty then raise exception 'Not enough available stock.'; end if;
    update public.inventory_items i set qty_available = i.qty_available - p_qty where i.id = p_item;
  elsif p_kind = 'issue' then
    if v_row.qty_available < p_qty then raise exception 'Not enough available stock.'; end if;
    update public.inventory_items i
    set qty_available = i.qty_available - p_qty, qty_issued = i.qty_issued + p_qty
    where i.id = p_item;
  elsif p_kind = 'return' then
    update public.inventory_items i
    set qty_available = i.qty_available + p_qty, qty_issued = greatest(i.qty_issued - p_qty, 0)
    where i.id = p_item;
  elsif p_kind = 'damaged' then
    if v_row.qty_available < p_qty then raise exception 'Not enough available stock.'; end if;
    update public.inventory_items i
    set qty_available = i.qty_available - p_qty, qty_damaged = i.qty_damaged + p_qty
    where i.id = p_item;
  elsif p_kind = 'adjust' then
    update public.inventory_items i set qty_available = p_qty where i.id = p_item;
  elsif p_kind = 'transfer' then
    update public.inventory_items i set location = coalesce(nullif(btrim(p_location), ''), i.location) where i.id = p_item;
  else
    raise exception 'Unknown movement.';
  end if;
  insert into public.inventory_movements (item_id, kind, qty, staff_id, ticket_id, location, note, created_by)
  values (p_item, p_kind, p_qty, p_staff, p_ticket, nullif(btrim(p_location), ''), nullif(btrim(p_note), ''),
    coalesce(nullif(auth.jwt() ->> 'email', ''), 'system'));
  return json_build_object('ok', true);
end;
$$;

create table if not exists public.modem_registry (
  id uuid primary key default gen_random_uuid(),
  serial text not null,
  customer_id uuid references public.customers (id) on delete set null,
  status text not null default 'in_stock' check (status in ('in_stock', 'installed', 'returned')),
  created_at timestamptz not null default now()
);
create unique index if not exists modem_registry_serial_uidx on public.modem_registry (lower(serial));

create table if not exists public.modem_registry_events (
  id uuid primary key default gen_random_uuid(),
  registry_id uuid not null references public.modem_registry (id) on delete cascade,
  customer_id uuid,
  event text not null,
  at timestamptz not null default now(),
  actor text
);

create unique index if not exists modem_registry_one_active_uidx
  on public.modem_registry (customer_id)
  where status = 'installed' and customer_id is not null;

create or replace function public.inventory_item_save(
  p_id uuid,
  p_category text,
  p_sku text,
  p_name text,
  p_uom text,
  p_min numeric,
  p_price numeric,
  p_location text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not (public.is_admin() or public.has_perm('inventory', 'edit')) then
    raise exception 'Not allowed to edit inventory.';
  end if;
  if nullif(btrim(p_sku), '') is null or nullif(btrim(p_name), '') is null then
    raise exception 'SKU and name are required.';
  end if;
  if p_id is null then
    insert into public.inventory_items (category, sku, name, uom, min_level, price, location)
    values (nullif(btrim(p_category), ''), btrim(p_sku), btrim(p_name), coalesce(nullif(btrim(p_uom), ''), 'pc'),
      coalesce(p_min, 0), coalesce(p_price, 0), nullif(btrim(p_location), ''))
    returning id into v_id;
  else
    update public.inventory_items i
    set category = nullif(btrim(p_category), ''), sku = btrim(p_sku), name = btrim(p_name),
        uom = coalesce(nullif(btrim(p_uom), ''), 'pc'), min_level = coalesce(p_min, 0),
        price = coalesce(p_price, 0), location = nullif(btrim(p_location), '')
    where i.id = p_id
    returning i.id into v_id;
  end if;
  return json_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.modem_registry_set(
  p_serial text,
  p_customer uuid,
  p_event text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not (public.is_admin() or public.has_perm('inventory', 'edit')) then
    raise exception 'Not allowed to update modems.';
  end if;
  if p_event not in ('install', 'return') then
    raise exception 'Event must be install or return.';
  end if;
  select m.id into v_id from public.modem_registry m where lower(m.serial) = lower(btrim(p_serial));
  if v_id is null then
    insert into public.modem_registry (serial, status)
    values (btrim(p_serial), 'in_stock')
    returning id into v_id;
  end if;
  if p_event = 'install' then
    if exists (
      select 1 from public.modem_registry m
      where m.customer_id = p_customer and m.status = 'installed' and m.id <> v_id
    ) then
      raise exception 'That customer already has an active modem.';
    end if;
    update public.modem_registry m
    set customer_id = p_customer, status = 'installed'
    where m.id = v_id;
  else
    update public.modem_registry m
    set customer_id = null, status = 'returned'
    where m.id = v_id;
  end if;
  insert into public.modem_registry_events (registry_id, customer_id, event, actor)
  values (v_id, p_customer, p_event, coalesce(nullif(auth.jwt() ->> 'email', ''), 'system'));
  return json_build_object('ok', true, 'id', v_id);
end;
$$;

-- Dispatch board. Status is derived. It does not write duty_status or tickets.
create or replace function public.tech_board()
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (public.is_admin() or public.has_perm('tickets', 'view')) then
    raise exception 'Not allowed to open the board.';
  end if;
  return coalesce((
    select json_agg(json_build_object(
      'id', s.id,
      'name', s.name,
      'status', case
        when exists (
          select 1 from public.attendance_punches ap
          join public.employees e on e.id = ap.employee_id
          where e.staff_id = s.id
            and ap.work_date = (now() at time zone 'Asia/Manila')::date
            and ap.punch_type = 'lunch_out'
            and not exists (
              select 1 from public.attendance_punches ap2
              where ap2.employee_id = ap.employee_id
                and ap2.work_date = ap.work_date
                and ap2.punch_type = 'lunch_in'
            )
        ) then 'on_lunch'
        when exists (
          select 1 from public.ops_tickets t
          where t.assigned_to = s.id and t.status = 'In Progress'
        ) then 'working'
        when exists (
          select 1 from public.ops_tickets t
          where t.assigned_to = s.id and t.status in ('Open', 'Assigned')
            and exists (
              select 1 from public.attendance_punches ap
              join public.employees e on e.id = ap.employee_id
              where e.staff_id = s.id
                and ap.work_date = (now() at time zone 'Asia/Manila')::date
                and ap.punch_type = 'clock_in'
            )
        ) then 'on_the_way'
        when exists (
          select 1 from public.ops_tickets t
          where t.assigned_to = s.id and t.status in ('Open', 'Assigned', 'In Progress')
        ) then 'assigned'
        when s.duty_status = 'Off' then 'off_duty'
        when not exists (
          select 1 from public.attendance_punches ap
          join public.employees e on e.id = ap.employee_id
          where e.staff_id = s.id
            and ap.work_date = (now() at time zone 'Asia/Manila')::date
            and ap.punch_type = 'clock_in'
        ) then 'absent'
        else 'available'
      end
    ) order by s.name)
    from public.staff s
    where s.role = 'tech' and s.active
  ), '[]'::json);
end;
$$;

-- Receipts
create sequence if not exists public.receipt_no_seq;

create table if not exists public.receipt_docs (
  id uuid primary key default gen_random_uuid(),
  receipt_no text not null unique,
  customer_id uuid not null references public.customers (id),
  invoice_id uuid references public.invoices (id),
  kind text not null check (kind in ('soa', 'receipt')),
  amount numeric(12, 2) not null default 0,
  voided boolean not null default false,
  voided_at timestamptz,
  void_reason text,
  created_by text,
  created_at timestamptz not null default now()
);

create or replace function public.issue_receipt(p_customer uuid, p_invoice uuid, p_kind text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.receipt_docs%rowtype;
  v_amount numeric;
  v_gcash text;
  v_name text;
  v_no text;
begin
  if not (public.is_admin() or public.has_perm('billing', 'print')) then
    raise exception 'Not allowed to issue a receipt.';
  end if;
  if p_kind not in ('soa', 'receipt') then
    raise exception 'Kind must be soa or receipt.';
  end if;
  select r.* into v_row
  from public.receipt_docs r
  where r.customer_id = p_customer and r.invoice_id is not distinct from p_invoice
    and r.kind = p_kind and r.voided = false
  limit 1;
  select i.amount into v_amount from public.invoices i where i.id = p_invoice;
  select s.value into v_gcash from public.app_settings s where s.key = 'gcash_number';
  select s.value into v_name from public.app_settings s where s.key = 'gcash_name';
  if v_row.id is null then
    v_no := 'FB-RCPT-' || lpad(nextval('public.receipt_no_seq')::text, 6, '0');
    insert into public.receipt_docs (receipt_no, customer_id, invoice_id, kind, amount, created_by)
    values (v_no, p_customer, p_invoice, p_kind, coalesce(v_amount, 0), coalesce(nullif(auth.jwt() ->> 'email', ''), 'system'))
    returning * into v_row;
  end if;
  return json_build_object(
    'ok', true, 'id', v_row.id, 'receipt_no', v_row.receipt_no, 'voided', v_row.voided,
    'amount', v_row.amount, 'kind', v_row.kind, 'gcash_number', v_gcash, 'gcash_name', v_name
  );
end;
$$;

create or replace function public.void_receipt(p_id uuid, p_reason text)
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can void a receipt.';
  end if;
  update public.receipt_docs r
  set voided = true, voided_at = now(), void_reason = nullif(btrim(p_reason), '')
  where r.id = p_id and r.voided = false;
  return json_build_object('ok', true);
end;
$$;

create or replace function public.portal_receipt_doc(token text, p_invoice uuid, p_kind text default 'soa')
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cust public.customers%rowtype;
  v_amount numeric;
  v_row public.receipt_docs%rowtype;
  v_no text;
  v_gcash text;
  v_name text;
begin
  if coalesce(p_kind, 'soa') not in ('soa', 'receipt') then
    raise exception 'Kind must be soa or receipt.';
  end if;
  v_cust := public.portal_customer(token);
  if not exists (
    select 1 from public.invoices i where i.id = p_invoice and i.customer_id = v_cust.id
  ) then
    raise exception 'Bill not found.';
  end if;
  select i.amount into v_amount from public.invoices i where i.id = p_invoice;
  select r.* into v_row
  from public.receipt_docs r
  where r.customer_id = v_cust.id and r.invoice_id = p_invoice and r.kind = coalesce(p_kind, 'soa') and r.voided = false
  limit 1;
  if v_row.id is null then
    v_no := 'FB-RCPT-' || lpad(nextval('public.receipt_no_seq')::text, 6, '0');
    insert into public.receipt_docs (receipt_no, customer_id, invoice_id, kind, amount, created_by)
    values (v_no, v_cust.id, p_invoice, coalesce(p_kind, 'soa'), coalesce(v_amount, 0), 'portal')
    returning * into v_row;
  end if;
  select s.value into v_gcash from public.app_settings s where s.key = 'gcash_number';
  select s.value into v_name from public.app_settings s where s.key = 'gcash_name';
  return json_build_object(
    'ok', true, 'receipt_no', v_row.receipt_no, 'voided', v_row.voided,
    'amount', v_row.amount, 'gcash_number', v_gcash, 'gcash_name', v_name
  );
end;
$$;

create or replace function public.exec_kpis(p_start date, p_end date, p_area text, p_investor uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_start date := coalesce(p_start, date_trunc('month', (now() at time zone 'Asia/Manila'))::date);
  v_end date := coalesce(p_end, (now() at time zone 'Asia/Manila')::date);
  v_area text := nullif(btrim(p_area), '');
  v_subs integer;
  v_collect numeric;
  v_recv numeric;
  v_open integer;
  v_techs integer;
  v_value numeric;
  v_used integer;
  v_cap integer;
begin
  if not (public.is_admin() or public.has_perm('reports', 'view')) then
    raise exception 'Not allowed to open the dashboard.';
  end if;
  select count(*) into v_subs
  from public.customers c
  where c.stage = 'active'
    and (v_area is null or c.area = v_area)
    and (p_investor is null or c.investor_id = p_investor);
  select coalesce(sum(p.amount), 0) into v_collect
  from public.payments p
  join public.customers c on c.id = p.customer_id
  where p.status = 'confirmed'
    and (p.confirmed_at at time zone 'Asia/Manila')::date between v_start and v_end
    and (v_area is null or c.area = v_area)
    and (p_investor is null or c.investor_id = p_investor);
  select coalesce(sum(i.amount), 0) into v_recv
  from public.invoices i
  join public.customers c on c.id = i.customer_id
  where i.status in ('unpaid', 'pending')
    and (v_area is null or c.area = v_area)
    and (p_investor is null or c.investor_id = p_investor);
  select count(*) into v_open
  from public.ops_tickets t
  left join public.customers c on c.id = t.customer_id
  where t.status <> 'Closed - Resolved'
    and (v_area is null or c.area = v_area)
    and (p_investor is null or c.investor_id = p_investor);
  select count(*) into v_techs
  from public.staff s
  where s.role = 'tech' and s.active and s.duty_status <> 'Off'
    and exists (
      select 1 from public.attendance_punches ap
      join public.employees e on e.id = ap.employee_id
      where e.staff_id = s.id
        and ap.work_date = (now() at time zone 'Asia/Manila')::date
        and ap.punch_type = 'clock_in'
    )
    and not exists (
      select 1 from public.ops_tickets t
      where t.assigned_to = s.id and t.status in ('Open', 'Assigned', 'In Progress')
    );
  select coalesce(sum(i.qty_available * i.price), 0) into v_value from public.inventory_items i;
  select coalesce(sum(n.port_capacity), 0) into v_cap
  from public.nap_boxes n
  where v_area is null or n.area = v_area;
  select count(*) into v_used
  from public.customers c
  where c.nap_id is not null
    and (v_area is null or c.area = v_area)
    and (p_investor is null or c.investor_id = p_investor);
  return json_build_object(
    'subscribers', v_subs,
    'collections', v_collect,
    'receivables', v_recv,
    'open_tickets', v_open,
    'techs_available', v_techs,
    'inventory_value', v_value,
    'nap_used', v_used,
    'nap_capacity', v_cap,
    'collections_by_day', coalesce((
      select json_agg(json_build_object('day', d.day, 'amount', d.amount) order by d.day)
      from (
        select (p.confirmed_at at time zone 'Asia/Manila')::date as day, sum(p.amount) as amount
        from public.payments p
        join public.customers c on c.id = p.customer_id
        where p.status = 'confirmed'
          and (p.confirmed_at at time zone 'Asia/Manila')::date between v_start and v_end
          and (v_area is null or c.area = v_area)
          and (p_investor is null or c.investor_id = p_investor)
        group by 1
      ) d
    ), '[]'::json),
    'tickets_by_status', coalesce((
      select json_agg(json_build_object('status', s.status, 'count', s.n))
      from (
        select t.status, count(*) as n
        from public.ops_tickets t
        left join public.customers c on c.id = t.customer_id
        where t.created_at::date between v_start and v_end
          and (v_area is null or c.area = v_area)
          and (p_investor is null or c.investor_id = p_investor)
        group by t.status
      ) s
    ), '[]'::json),
    'subscribers_by_area', coalesce((
      select json_agg(json_build_object('area', a.area, 'count', a.n) order by a.n desc)
      from (
        select coalesce(nullif(c.area, ''), '—') as area, count(*) as n
        from public.customers c
        where c.stage = 'active'
          and (v_area is null or c.area = v_area)
          and (p_investor is null or c.investor_id = p_investor)
        group by 1
      ) a
    ), '[]'::json)
  );
end;
$$;

-- RLS
alter table public.perm_roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_permissions enable row level security;
alter table public.audit_logs enable row level security;
alter table public.inventory_items enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.modem_registry enable row level security;
alter table public.modem_registry_events enable row level security;
alter table public.receipt_docs enable row level security;

revoke all on table public.perm_roles from public, anon, authenticated;
revoke all on table public.role_permissions from public, anon, authenticated;
revoke all on table public.user_permissions from public, anon, authenticated;
revoke all on table public.audit_logs from public, anon, authenticated;
revoke all on table public.inventory_items from public, anon, authenticated;
revoke all on table public.inventory_movements from public, anon, authenticated;
revoke all on table public.modem_registry from public, anon, authenticated;
revoke all on table public.modem_registry_events from public, anon, authenticated;
revoke all on table public.receipt_docs from public, anon, authenticated;

grant select on public.perm_roles to authenticated;
grant select on public.role_permissions to authenticated;
grant select on public.user_permissions to authenticated;
grant select on public.audit_logs to authenticated;
grant select on public.inventory_items to authenticated;
grant select on public.inventory_movements to authenticated;
grant select on public.modem_registry to authenticated;
grant select on public.modem_registry_events to authenticated;
grant select on public.receipt_docs to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'perm_roles' and policyname = 'perm_roles_admin') then
    create policy perm_roles_admin on public.perm_roles for select to authenticated
      using (public.is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'role_permissions' and policyname = 'role_permissions_admin') then
    create policy role_permissions_admin on public.role_permissions for select to authenticated
      using (public.is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'user_permissions' and policyname = 'user_permissions_admin') then
    create policy user_permissions_admin on public.user_permissions for select to authenticated
      using (public.is_admin());
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'audit_logs' and policyname = 'audit_logs_read') then
    create policy audit_logs_read on public.audit_logs for select to authenticated
      using (public.has_perm('reports', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'inventory_items' and policyname = 'inventory_items_perm') then
    create policy inventory_items_perm on public.inventory_items for select to authenticated
      using (public.is_admin() or public.has_perm('inventory', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'inventory_movements' and policyname = 'inventory_movements_read') then
    create policy inventory_movements_read on public.inventory_movements for select to authenticated
      using (public.is_admin() or public.has_perm('inventory', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'modem_registry' and policyname = 'modem_registry_perm') then
    create policy modem_registry_perm on public.modem_registry for select to authenticated
      using (public.is_admin() or public.has_perm('inventory', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'modem_registry_events' and policyname = 'modem_registry_events_read') then
    create policy modem_registry_events_read on public.modem_registry_events for select to authenticated
      using (public.is_admin() or public.has_perm('inventory', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'receipt_docs' and policyname = 'receipt_docs_read') then
    create policy receipt_docs_read on public.receipt_docs for select to authenticated
      using (public.is_admin() or public.has_perm('billing', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'customers' and policyname = 'customers_perm_select') then
    create policy customers_perm_select on public.customers for select to authenticated
      using (public.has_perm('customers', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'payments' and policyname = 'payments_perm_select') then
    create policy payments_perm_select on public.payments for select to authenticated
      using (public.has_perm('payments', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'ops_tickets' and policyname = 'ops_tickets_perm_select') then
    create policy ops_tickets_perm_select on public.ops_tickets for select to authenticated
      using (public.has_perm('tickets', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'invoices' and policyname = 'invoices_perm_select') then
    create policy invoices_perm_select on public.invoices for select to authenticated
      using (public.has_perm('billing', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'tickets' and policyname = 'tickets_perm_select') then
    create policy tickets_perm_select on public.tickets for select to authenticated
      using (public.has_perm('installations', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'employees' and policyname = 'employees_perm_select') then
    create policy employees_perm_select on public.employees for select to authenticated
      using (public.has_perm('payroll_dtr', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'attendance_punches' and policyname = 'attendance_punches_perm_select') then
    create policy attendance_punches_perm_select on public.attendance_punches for select to authenticated
      using (public.has_perm('payroll_dtr', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'investors' and policyname = 'investors_perm_select') then
    create policy investors_perm_select on public.investors for select to authenticated
      using (public.has_perm('investors', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'investor_splits' and policyname = 'investor_splits_perm_select') then
    create policy investor_splits_perm_select on public.investor_splits for select to authenticated
      using (public.has_perm('investors', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'nap_boxes' and policyname = 'nap_boxes_perm_select') then
    create policy nap_boxes_perm_select on public.nap_boxes for select to authenticated
      using (public.has_perm('network', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'staff' and policyname = 'staff_perm_select') then
    create policy staff_perm_select on public.staff for select to authenticated
      using (public.has_perm('users', 'view'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'app_settings' and policyname = 'app_settings_perm_select') then
    create policy app_settings_perm_select on public.app_settings for select to authenticated
      using (public.has_perm('settings', 'view'));
  end if;
end $$;

revoke all on function public.has_perm(text, text) from public, anon, authenticated;
revoke all on function public.my_view_perms() from public, anon, authenticated;
revoke all on function public.write_audit() from public, anon, authenticated;
revoke all on function public.audit_logs_block() from public, anon, authenticated;
revoke all on function public.save_perm_role(uuid, text, jsonb) from public, anon, authenticated;
revoke all on function public.save_user_perm(uuid, text, text, boolean) from public, anon, authenticated;
revoke all on function public.assign_perm_role(uuid, uuid) from public, anon, authenticated;
revoke all on function public.inventory_item_save(uuid, text, text, text, text, numeric, numeric, text) from public, anon, authenticated;
revoke all on function public.inventory_move(uuid, text, numeric, uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.exec_kpis(date, date, text, uuid) from public, anon, authenticated;
revoke all on function public.modem_registry_set(text, uuid, text) from public, anon, authenticated;
revoke all on function public.tech_board() from public, anon, authenticated;
revoke all on function public.issue_receipt(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.void_receipt(uuid, text) from public, anon, authenticated;
revoke all on function public.portal_receipt_doc(text, uuid, text) from public, anon, authenticated;

grant execute on function public.has_perm(text, text) to authenticated;
grant execute on function public.my_view_perms() to authenticated;
grant execute on function public.save_perm_role(uuid, text, jsonb) to authenticated;
grant execute on function public.save_user_perm(uuid, text, text, boolean) to authenticated;
grant execute on function public.assign_perm_role(uuid, uuid) to authenticated;
grant execute on function public.inventory_item_save(uuid, text, text, text, text, numeric, numeric, text) to authenticated;
grant execute on function public.inventory_move(uuid, text, numeric, uuid, uuid, text, text) to authenticated;
grant execute on function public.exec_kpis(date, date, text, uuid) to authenticated;
grant execute on function public.modem_registry_set(text, uuid, text) to authenticated;
grant execute on function public.tech_board() to authenticated;
grant execute on function public.issue_receipt(uuid, uuid, text) to authenticated;
grant execute on function public.void_receipt(uuid, text) to authenticated;
grant execute on function public.portal_receipt_doc(text, uuid, text) to anon, authenticated;
