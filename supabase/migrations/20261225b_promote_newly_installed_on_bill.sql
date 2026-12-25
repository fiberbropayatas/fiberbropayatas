-- Review before applying. This file is not applied by the pull request.
-- After a monthly bill is created, promote Newly Installed customers to Active
-- when installation happened before that billing month. Reconnected, FREE,
-- and Disconnected statuses are left unchanged.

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
    select c.id, c.due_date_number, c.installation_date, c.monthly_bill, c.price, c.account_status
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
      if lower(trim(coalesce(v_cust.account_status, ''))) = 'newly installed'
         and (v_cust.installation_date is null or v_cust.installation_date < date_trunc('month', v_due_on)::date) then
        update public.customers
           set account_status = 'Active'
         where id = v_cust.id
           and lower(trim(coalesce(account_status, ''))) = 'newly installed';
        v_cust.account_status := 'Active';
      end if;
      v_inserted := v_inserted + 1;
    end loop;
  end loop;
  return v_inserted;
end;
$$;

create or replace function public.generate_invoices(p_period text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_period !~ '^[0-9]{4}-[0-9]{2}$' then raise exception 'Period must be YYYY-MM'; end if;
  insert into invoices(customer_id, period, amount, due_date, created_by)
  select c.id, p_period, coalesce(c.monthly_bill, c.price),
    make_date(split_part(p_period,'-',1)::int, split_part(p_period,'-',2)::int, least(greatest(coalesce(c.due_date_number, 1), 1), 28)),
    coalesce(auth.jwt() ->> 'email', 'system')
  from customers c
  where c.stage = 'active' and coalesce(c.monthly_bill, c.price) is not null
  on conflict (customer_id, period) do nothing;
  get diagnostics n = row_count;

  update public.customers c
     set account_status = 'Active'
   where c.stage = 'active'
     and lower(trim(coalesce(c.account_status, ''))) = 'newly installed'
     and (c.installation_date is null or c.installation_date < to_date(p_period || '-01', 'YYYY-MM-DD'))
     and exists (
       select 1 from public.invoices i
       where i.customer_id = c.id and i.period = p_period
     );

  return n;
end;
$$;

revoke all on function public.generate_upcoming_bills_job() from public;
revoke all on function public.generate_invoices(text) from public;
grant execute on function public.generate_invoices(text) to authenticated;
