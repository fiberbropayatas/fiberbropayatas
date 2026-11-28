-- Open tickets stay unassigned until a technician claims one.
-- Do not apply from the site. One open ticket per technician, enforced with locks.

create table if not exists public.ticket_technicians (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.ops_tickets (id) on delete cascade,
  ticket_kind text not null default 'ops',
  technician_id uuid not null references public.staff (id),
  role text not null check (role in ('main', 'helper')),
  assigned_at timestamptz not null default now(),
  released_at timestamptz,
  released_reason text
);

create unique index if not exists ticket_technicians_one_main
  on public.ticket_technicians (ticket_id)
  where role = 'main' and released_at is null;

create unique index if not exists ticket_technicians_one_open
  on public.ticket_technicians (technician_id)
  where released_at is null;

create unique index if not exists ticket_technicians_active_pair
  on public.ticket_technicians (ticket_id, technician_id)
  where released_at is null;

create or replace function public.ticket_status_open(p_status text)
returns boolean
language sql
immutable
as $$
  select p_status is not null
    and p_status not in ('Closed - Resolved', 'Cancelled', 'Resolved', 'Closed');
$$;

create or replace function public.tech_on_open_ticket(p_staff uuid, p_statuses text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.ops_tickets t
    where t.status = any(p_statuses)
      and (
        t.assigned_to = p_staff
        or t.helpers @> array[p_staff]
        or exists (
          select 1 from public.ticket_technicians tt
          where tt.ticket_id = t.id
            and tt.technician_id = p_staff
            and tt.released_at is null
        )
      )
  );
$$;

create or replace function public.ticket_crew_log(p_action text, p_ticket uuid, p_tech uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_logs (actor, action, table_name, record_id, new_data)
  values (
    coalesce(nullif(auth.jwt() ->> 'email', ''), 'system'),
    p_action,
    'ticket_technicians',
    p_ticket::text,
    jsonb_build_object('technician_id', p_tech, 'role', p_role)
  );
exception
  when undefined_table then
    null;
end;
$$;

create or replace function public.ticket_release_crew(p_ticket uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.ticket_technicians tt
  set released_at = now(), released_reason = p_reason
  where tt.ticket_id = p_ticket and tt.released_at is null;
end;
$$;

create or replace function public.ops_tickets_release_crew()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.ticket_status_open(old.status) and not public.ticket_status_open(new.status) then
    perform public.ticket_release_crew(new.id, 'closed');
  end if;
  return new;
end;
$$;

drop trigger if exists ops_tickets_release_crew on public.ops_tickets;
create trigger ops_tickets_release_crew
  after update of status on public.ops_tickets
  for each row execute function public.ops_tickets_release_crew();

create or replace function public.claim_ops_ticket(p_ticket uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := public.current_staff_id();
  v_status text;
  v_main uuid;
begin
  if not (public.is_tech() or public.is_admin()) then
    raise exception 'Only a technician can claim a ticket.';
  end if;
  if v_me is null then
    raise exception 'No staff row for this login.';
  end if;
  select t.status into v_status from public.ops_tickets t where t.id = p_ticket for update;
  if not found then
    raise exception 'Ticket not found.';
  end if;
  if not public.ticket_status_open(v_status) then
    raise exception 'This ticket is already closed.';
  end if;
  perform 1 from public.ticket_technicians tt
  where tt.released_at is null and (tt.ticket_id = p_ticket or tt.technician_id = v_me)
  for update;
  select tt.technician_id into v_main
  from public.ticket_technicians tt
  where tt.ticket_id = p_ticket and tt.role = 'main' and tt.released_at is null;
  if v_main is not null and v_main is distinct from v_me then
    raise exception 'This ticket already has a main technician.';
  end if;
  if exists (
    select 1 from public.ticket_technicians tt
    where tt.technician_id = v_me and tt.released_at is null and tt.ticket_id is distinct from p_ticket
  ) or exists (
    select 1 from public.ops_tickets t
    where public.ticket_status_open(t.status)
      and t.id is distinct from p_ticket
      and (t.assigned_to = v_me or t.helpers @> array[v_me])
  ) then
    raise exception 'You already have an open ticket.';
  end if;
  if v_main is null then
    insert into public.ticket_technicians (ticket_id, ticket_kind, technician_id, role)
    values (p_ticket, 'ops', v_me, 'main');
    perform public.ticket_crew_log('claim', p_ticket, v_me, 'main');
  end if;
  update public.ops_tickets t
  set assigned_to = v_me,
      status = case when t.status = 'Open' then 'Assigned' else t.status end
  where t.id = p_ticket;
  return json_build_object('ok', true);
exception
  when unique_violation then
    raise exception 'You already have an open ticket.';
end;
$$;

create or replace function public.set_ticket_helpers(p_ticket uuid, p_helpers uuid[])
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := public.current_staff_id();
  v_main uuid;
  v_helper uuid;
  v_keep uuid[];
begin
  if coalesce(array_length(p_helpers, 1), 0) > 10 then
    raise exception 'A ticket can have at most 10 helpers.';
  end if;
  select t.assigned_to into v_main from public.ops_tickets t where t.id = p_ticket for update;
  if not found then
    raise exception 'Ticket not found.';
  end if;
  select tt.technician_id into v_main
  from public.ticket_technicians tt
  where tt.ticket_id = p_ticket and tt.role = 'main' and tt.released_at is null;
  if not (public.is_admin() or v_main = v_me) then
    raise exception 'Only the main technician or an admin can pick helpers.';
  end if;
  v_keep := coalesce((
    select array_agg(distinct x.helper)
    from unnest(coalesce(p_helpers, '{}')) as x(helper)
    where x.helper is not null and x.helper is distinct from v_main
  ), '{}');
  if coalesce(array_length(v_keep, 1), 0) > 10 then
    raise exception 'A ticket can have at most 10 helpers.';
  end if;
  if v_main is null then
    if coalesce(array_length(v_keep, 1), 0) > 0 then
      raise exception 'Claim the ticket before adding helpers.';
    end if;
    update public.ops_tickets t set helpers = '{}' where t.id = p_ticket;
    return json_build_object('ok', true);
  end if;
  perform 1 from public.ticket_technicians tt
  where tt.released_at is null and (tt.ticket_id = p_ticket or tt.technician_id = any(v_keep))
  for update;
  update public.ticket_technicians tt
  set released_at = now(), released_reason = 'removed'
  where tt.ticket_id = p_ticket and tt.role = 'helper' and tt.released_at is null
    and not (tt.technician_id = any(v_keep));
  foreach v_helper in array v_keep loop
    if exists (
      select 1 from public.ticket_technicians tt
      where tt.technician_id = v_helper and tt.released_at is null and tt.ticket_id is distinct from p_ticket
    ) or exists (
      select 1 from public.ops_tickets t
      where public.ticket_status_open(t.status)
        and t.id is distinct from p_ticket
        and (t.assigned_to = v_helper or t.helpers @> array[v_helper])
    ) then
      raise exception 'A chosen helper already has an open ticket.';
    end if;
    if not exists (
      select 1 from public.ticket_technicians tt
      where tt.ticket_id = p_ticket and tt.technician_id = v_helper and tt.released_at is null
    ) then
      insert into public.ticket_technicians (ticket_id, ticket_kind, technician_id, role)
      values (p_ticket, 'ops', v_helper, 'helper');
      perform public.ticket_crew_log('helper', p_ticket, v_helper, 'helper');
    end if;
  end loop;
  update public.ops_tickets t
  set helpers = v_keep
  where t.id = p_ticket;
  return json_build_object('ok', true);
exception
  when unique_violation then
    raise exception 'A chosen helper already has an open ticket.';
end;
$$;

create or replace function public.admin_set_ticket_crew(
  p_ticket uuid,
  p_main uuid,
  p_helpers uuid[],
  p_status text,
  p_issue text,
  p_notes text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old uuid;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can reassign a ticket.';
  end if;
  perform 1 from public.ops_tickets t where t.id = p_ticket for update;
  if not found then
    raise exception 'Ticket not found.';
  end if;
  if p_status is not null and not public.ticket_status_open(p_status) then
    update public.ops_tickets t
    set status = p_status,
        issue = coalesce(nullif(btrim(p_issue), ''), t.issue),
        notes = nullif(btrim(p_notes), '')
    where t.id = p_ticket;
    return json_build_object('ok', true);
  end if;
  perform 1 from public.ticket_technicians tt
  where tt.released_at is null and (tt.ticket_id = p_ticket or tt.technician_id = p_main)
  for update;
  select tt.technician_id into v_old
  from public.ticket_technicians tt
  where tt.ticket_id = p_ticket and tt.role = 'main' and tt.released_at is null;
  if p_main is null then
    update public.ticket_technicians tt
    set released_at = now(), released_reason = 'admin'
    where tt.ticket_id = p_ticket and tt.role = 'main' and tt.released_at is null;
    update public.ops_tickets t
    set assigned_to = null,
        status = case when t.status = 'Assigned' then 'Open' else coalesce(p_status, t.status) end
    where t.id = p_ticket;
  elsif v_old is distinct from p_main then
    if exists (
      select 1 from public.ticket_technicians tt
      where tt.technician_id = p_main and tt.released_at is null and tt.ticket_id is distinct from p_ticket
    ) then
      raise exception 'That technician already has an open ticket.';
    end if;
    update public.ticket_technicians tt
    set released_at = now(), released_reason = 'admin'
    where tt.ticket_id = p_ticket and tt.released_at is null and tt.technician_id in (v_old, p_main);
    insert into public.ticket_technicians (ticket_id, ticket_kind, technician_id, role)
    values (p_ticket, 'ops', p_main, 'main');
    perform public.ticket_crew_log('reassign', p_ticket, p_main, 'main');
    update public.ops_tickets t
    set assigned_to = p_main,
        status = case
          when coalesce(p_status, t.status) = 'Open' then 'Assigned'
          else coalesce(p_status, t.status)
        end
    where t.id = p_ticket;
  elsif p_status is not null then
    update public.ops_tickets t set status = p_status where t.id = p_ticket;
  end if;
  update public.ops_tickets t
  set issue = coalesce(nullif(btrim(p_issue), ''), t.issue),
      notes = nullif(btrim(p_notes), '')
  where t.id = p_ticket;
  return public.set_ticket_helpers(p_ticket, p_helpers);
exception
  when unique_violation then
    raise exception 'That technician already has an open ticket.';
end;
$$;

create or replace function public.ticket_free_techs(p_ticket uuid)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (public.is_admin() or public.is_tech()) then
    raise exception 'Not allowed.';
  end if;
  return coalesce((
    select json_agg(json_build_object('id', s.id, 'name', s.name) order by s.name)
    from public.staff s
    where s.role = 'tech' and s.active
      and not exists (
        select 1 from public.ticket_technicians tt
        where tt.technician_id = s.id and tt.released_at is null
          and tt.ticket_id is distinct from p_ticket
      )
      and not exists (
        select 1 from public.ops_tickets t
        where public.ticket_status_open(t.status)
          and t.id is distinct from p_ticket
          and (t.assigned_to = s.id or t.helpers @> array[s.id])
      )
  ), '[]'::json);
end;
$$;

create or replace function public.ticket_visible_to_caller(p_ticket uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or exists (
    select 1
    from public.ops_tickets t
    where t.id = p_ticket
      and public.is_tech()
      and (
        t.assigned_to = public.current_staff_id()
        or t.helpers @> array[public.current_staff_id()]
        or exists (
          select 1 from public.ticket_technicians tt
          where tt.ticket_id = t.id
            and tt.technician_id = public.current_staff_id()
            and tt.released_at is null
        )
      )
  );
$$;

create or replace function public.tech_my_work()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := public.current_staff_id();
begin
  if not (public.is_admin() or public.is_tech()) then
    raise exception 'Only a tech or an admin can open this list.';
  end if;
  return json_build_object(
    'duty_status', (select duty_status from public.staff where id = v_me),
    'staff_id', v_me,
    'free_techs', public.ticket_free_techs(null),
    'open_tickets', coalesce((
      select json_agg(json_build_object(
        'id', t.id,
        'ticket_no', t.ticket_no,
        'ticket_type', t.ticket_type,
        'issue', t.issue,
        'status', t.status,
        'customer_name', c.name,
        'account_number', c.account_number,
        'address', c.address,
        'area', c.area
      ) order by t.created_at desc)
      from public.ops_tickets t
      left join public.customers c on c.id = t.customer_id
      where public.ticket_status_open(t.status)
        and t.assigned_to is null
        and not exists (
          select 1 from public.ticket_technicians tt
          where tt.ticket_id = t.id and tt.role = 'main' and tt.released_at is null
        )
    ), '[]'::json),
    'tickets', coalesce((
      select json_agg(json_build_object(
        'id', t.id,
        'ticket_no', t.ticket_no,
        'ticket_type', t.ticket_type,
        'issue', t.issue,
        'status', t.status,
        'notes', t.notes,
        'resolution', t.resolution,
        'assigned_to', t.assigned_to,
        'role', (
          select tt.role from public.ticket_technicians tt
          where tt.ticket_id = t.id and tt.technician_id = v_me and tt.released_at is null
        ),
        'helpers', coalesce((
          select json_agg(json_build_object('id', s.id, 'name', s.name) order by s.name)
          from public.ticket_technicians tt
          join public.staff s on s.id = tt.technician_id
          where tt.ticket_id = t.id and tt.role = 'helper' and tt.released_at is null
        ), '[]'::json),
        'customer_id', t.customer_id,
        'customer_name', c.name,
        'account_number', c.account_number,
        'address', c.address,
        'area', c.area,
        'mobile', coalesce(c.mobile, c.contact_number),
        'lp', c.lp,
        'nap', c.nap,
        'port', c.port,
        'materials', coalesce((
          select json_agg(json_build_object('id', m.id, 'item', m.item, 'qty', m.qty, 'unit_cost', m.unit_cost))
          from public.ticket_materials m where m.ticket_id = t.id
        ), '[]'::json),
        'notes_log', coalesce((
          select json_agg(json_build_object('id', n.id, 'body', n.body, 'created_by', n.created_by, 'created_at', n.created_at) order by n.created_at)
          from public.ticket_notes n where n.ticket_id = t.id
        ), '[]'::json),
        'photos', coalesce((
          select json_agg(json_build_object('id', p.id, 'path', p.path))
          from public.ticket_photos p where p.ticket_id = t.id
        ), '[]'::json)
      ) order by t.created_at desc)
      from public.ops_tickets t
      left join public.customers c on c.id = t.customer_id
      where public.is_admin()
         or t.assigned_to = v_me
         or t.helpers @> array[v_me]
         or exists (
           select 1 from public.ticket_technicians tt
           where tt.ticket_id = t.id and tt.technician_id = v_me and tt.released_at is null
         )
    ), '[]'::json)
  );
end;
$$;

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
        when public.tech_on_open_ticket(s.id, array['In Progress']) then 'working'
        when public.tech_on_open_ticket(s.id, array['Open', 'Assigned'])
          and exists (
            select 1 from public.attendance_punches ap
            join public.employees e on e.id = ap.employee_id
            where e.staff_id = s.id
              and ap.work_date = (now() at time zone 'Asia/Manila')::date
              and ap.punch_type = 'clock_in'
          ) then 'on_the_way'
        when public.tech_on_open_ticket(s.id, array['Open', 'Assigned', 'In Progress']) then 'assigned'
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
    and not public.tech_on_open_ticket(s.id, array['Open', 'Assigned', 'In Progress']);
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

alter table public.ticket_technicians enable row level security;
revoke all on table public.ticket_technicians from public, anon, authenticated;
grant select on public.ticket_technicians to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ticket_technicians' and policyname = 'ticket_technicians_admin_select'
  ) then
    create policy ticket_technicians_admin_select on public.ticket_technicians
      for select to authenticated
      using (public.is_admin());
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ticket_technicians' and policyname = 'ticket_technicians_tech_select'
  ) then
    create policy ticket_technicians_tech_select on public.ticket_technicians
      for select to authenticated
      using (public.is_tech() and technician_id = public.current_staff_id());
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ops_tickets' and policyname = 'ops_tickets_tech_open'
  ) then
    create policy ops_tickets_tech_open on public.ops_tickets
      for select to authenticated
      using (
        public.is_tech()
        and public.ticket_status_open(status)
        and assigned_to is null
      );
  end if;
end $$;

revoke all on function public.ticket_status_open(text) from public, anon, authenticated;
revoke all on function public.tech_on_open_ticket(uuid, text[]) from public, anon, authenticated;
revoke all on function public.ticket_crew_log(text, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.ticket_release_crew(uuid, text) from public, anon, authenticated;
revoke all on function public.ops_tickets_release_crew() from public, anon, authenticated;
revoke all on function public.claim_ops_ticket(uuid) from public, anon, authenticated;
revoke all on function public.set_ticket_helpers(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.admin_set_ticket_crew(uuid, uuid, uuid[], text, text, text) from public, anon, authenticated;
revoke all on function public.ticket_free_techs(uuid) from public, anon, authenticated;
revoke all on function public.tech_board() from public, anon, authenticated;
revoke all on function public.exec_kpis(date, date, text, uuid) from public, anon, authenticated;
revoke all on function public.tech_my_work() from public, anon, authenticated;
revoke all on function public.ticket_visible_to_caller(uuid) from public, anon, authenticated;

grant execute on function public.claim_ops_ticket(uuid) to authenticated;
grant execute on function public.set_ticket_helpers(uuid, uuid[]) to authenticated;
grant execute on function public.admin_set_ticket_crew(uuid, uuid, uuid[], text, text, text) to authenticated;
grant execute on function public.ticket_free_techs(uuid) to authenticated;
grant execute on function public.tech_board() to authenticated;
grant execute on function public.exec_kpis(date, date, text, uuid) to authenticated;
grant execute on function public.tech_my_work() to authenticated;
grant execute on function public.ticket_visible_to_caller(uuid) to authenticated;
grant execute on function public.tech_on_open_ticket(uuid, text[]) to authenticated;
