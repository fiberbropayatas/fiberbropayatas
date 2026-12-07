-- Amount due on an invoice is amount + previous_balance.
-- An invoice is paid only when confirmed payments cover both.
-- Void invoices are left unchanged.
--
-- Carry-forward rule, so a customer's debt is not counted twice:
-- generate_upcoming_bills_job used to copy every older open invoice's
-- unpaid monthly amount into the new invoice's previous_balance while
-- those older invoices stayed open. The new bill now copies only the
-- unpaid previous_balance of the newest older open monthly invoice
-- (old debt that is not itself another open invoice's monthly charge).
-- Displays use the same rule: add previous_balance only on the newest
-- open invoice, and add every open invoice's (amount - confirmed payments).

create or replace function public.apply_invoice_payment_state(p_invoice uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  bill_amount numeric;
  bill_old numeric;
  bill_status text;
  paid_sum numeric;
  waiting boolean;
begin
  if p_invoice is null then
    return;
  end if;
  select amount, previous_balance, status
    into bill_amount, bill_old, bill_status
  from public.invoices where id = p_invoice;
  if bill_status = 'void' or bill_amount is null then
    return;
  end if;
  select coalesce(sum(amount), 0) into paid_sum
  from public.payments
  where invoice_id = p_invoice and status = 'confirmed';
  select exists (
    select 1 from public.payments
    where invoice_id = p_invoice and status = 'pending'
  ) into waiting;
  if paid_sum + 0.009 >= coalesce(bill_amount, 0) + coalesce(bill_old, 0) then
    update public.invoices
      set status = 'paid', paid_at = coalesce(paid_at, now())
      where id = p_invoice;
  elsif paid_sum > 0 or waiting then
    update public.invoices
      set status = 'pending', paid_at = null
      where id = p_invoice;
  else
    update public.invoices
      set status = 'unpaid', paid_at = null
      where id = p_invoice;
  end if;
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
        v_cust.id, v_period_key, v_label, public.next_bill_number(), v_fee, v_prev_bal,
        v_due_on, 'unpaid', 'auto', 'monthly'
      );
      v_inserted := v_inserted + 1;
    end loop;
  end loop;
  return v_inserted;
end;
$$;

create or replace function public.submit_payment(
  acct text,
  p_invoice uuid,
  p_amount numeric,
  p_method text,
  p_reference text,
  p_payer text,
  p_proof text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare c_id uuid; i record; pid uuid; covered numeric;
begin
  select id into c_id from customers where account_number = trim(acct) limit 1;
  if c_id is null then raise exception 'Account not found'; end if;
  select * into i from invoices where id = p_invoice and customer_id = c_id;
  if i.id is null then raise exception 'Bill not found'; end if;
  if i.status not in ('unpaid','pending') then raise exception 'This bill is already settled'; end if;
  select coalesce(sum(amount), 0) into covered
  from payments
  where invoice_id = i.id and status = 'confirmed';
  if covered + 0.009 >= coalesce(i.amount, 0) + coalesce(i.previous_balance, 0) then
    raise exception 'This bill is already paid.';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000 then raise exception 'Invalid amount'; end if;
  if p_method not in ('gcash','maya','bank','other') then raise exception 'Invalid method'; end if;
  if p_reference is null or length(trim(p_reference)) < 4 or length(p_reference) > 64 then raise exception 'Enter the reference number'; end if;
  if p_proof is not null and (p_proof !~ '^proofs/[A-Za-z0-9._/-]+$' or length(p_proof) > 200) then raise exception 'Invalid proof'; end if;
  if (select count(*) from payments where customer_id = c_id and submitted_at > now() - interval '1 hour') >= 5 then raise exception 'Too many submissions, try again later'; end if;
  insert into payments(invoice_id, customer_id, amount, method, reference_no, payer_name, proof_path, status, source)
  values (i.id, c_id, p_amount, p_method, trim(p_reference), left(p_payer, 120), p_proof, 'pending', 'website') returning id into pid;
  return json_build_object('ok', true, 'id', pid);
end;
$$;

create or replace function public.refresh_wallet_credit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cid uuid := coalesce(new.customer_id, old.customer_id);
  paid numeric;
  billed numeric;
  old_balance numeric;
begin
  if cid is null then
    return coalesce(new, old);
  end if;
  select coalesce(sum(amount), 0) into paid
  from public.payments
  where customer_id = cid and status = 'confirmed';
  select coalesce(sum(amount), 0) into billed
  from public.invoices
  where customer_id = cid and status <> 'void';
  select coalesce(previous_balance, 0) into old_balance
  from public.invoices
  where customer_id = cid and status <> 'void'
  order by period desc nulls last, created_at desc nulls last
  limit 1;
  update public.customers
  set wallet_credit = greatest(paid - (billed + coalesce(old_balance, 0)), 0)
  where id = cid;
  return coalesce(new, old);
end;
$$;
