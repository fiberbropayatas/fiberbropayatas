-- Review before applying. This file is not applied by the pull request.
-- Payment verification, OCR assistance, and auditable reversals.
-- OCR never approves a payment. Staff approval stays mandatory.

alter table public.payment_submissions add column if not exists ocr_ref text;
alter table public.payment_submissions add column if not exists ocr_amount numeric;
alter table public.payment_submissions add column if not exists ocr_date text;
alter table public.payment_submissions add column if not exists ocr_receiver text;
alter table public.payment_submissions add column if not exists ocr_confidence numeric;
alter table public.payment_submissions add column if not exists ocr_raw_text text;
alter table public.payment_submissions add column if not exists ocr_flags jsonb not null default '[]'::jsonb;
alter table public.payment_submissions add column if not exists matched_gcash_ref_id uuid;
alter table public.payment_submissions add column if not exists duplicate_of_submission_id uuid;
alter table public.payment_submissions add column if not exists duplicate_payment_id uuid;
alter table public.payment_submissions add column if not exists review_note text;
alter table public.payment_submissions add column if not exists reviewed_by text;
alter table public.payment_submissions add column if not exists reviewed_at timestamptz;
alter table public.payment_submissions add column if not exists approved_payment_id uuid;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'payment_submissions'
      and column_name = 'ocr_date' and data_type = 'date'
  ) then
    alter table public.payment_submissions
      alter column ocr_date type text using ocr_date::text;
  end if;
end $$;

alter table public.payment_submissions drop constraint if exists payment_submissions_status_check;
alter table public.payment_submissions add constraint payment_submissions_status_check
  check (status in (
    'submitted', 'ocr_processing', 'ocr_processed', 'for_review', 'needs_review',
    'pending_clarification', 'approved', 'rejected', 'duplicate', 'duplicate_flagged', 'cancelled'
  ));

alter table public.payment_submissions drop constraint if exists payment_submissions_matched_gcash_ref_id_fkey;
alter table public.payment_submissions
  add constraint payment_submissions_matched_gcash_ref_id_fkey
  foreign key (matched_gcash_ref_id) references public.gcash_refs (id);

alter table public.payment_submissions drop constraint if exists payment_submissions_duplicate_of_submission_id_fkey;
alter table public.payment_submissions
  add constraint payment_submissions_duplicate_of_submission_id_fkey
  foreign key (duplicate_of_submission_id) references public.payment_submissions (id);

alter table public.payment_submissions drop constraint if exists payment_submissions_duplicate_payment_id_fkey;
alter table public.payment_submissions
  add constraint payment_submissions_duplicate_payment_id_fkey
  foreign key (duplicate_payment_id) references public.payments (id);

alter table public.payment_submissions drop constraint if exists payment_submissions_approved_payment_id_fkey;
alter table public.payment_submissions
  add constraint payment_submissions_approved_payment_id_fkey
  foreign key (approved_payment_id) references public.payments (id);

alter table public.payments add column if not exists reversed_at timestamptz;
alter table public.payments add column if not exists reversed_by text;
alter table public.payments add column if not exists reversal_reason text;

create or replace function public.can_review_payments()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
    or public.staff_access_role() in ('super_admin', 'billing_staff');
$$;

create or replace function public.refresh_customer_total_balance(p_customer uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_customer is null then
    return;
  end if;
  update public.customers
  set total_balance = coalesce((
    select sum(greatest(
      coalesce(i.amount, 0) + coalesce(i.previous_balance, 0) - coalesce((
        select sum(p.amount)
        from public.payments p
        where p.invoice_id = i.id
          and p.status = 'confirmed'
          and p.reversed_at is null
      ), 0),
      0
    ))
    from public.invoices i
    where i.customer_id = p_customer
      and i.status not in ('void', 'paid')
  ), 0)
  where id = p_customer;
end;
$$;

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
  where invoice_id = p_invoice and status = 'confirmed' and reversed_at is null;
  select exists (
    select 1 from public.payments
    where invoice_id = p_invoice and status = 'pending' and reversed_at is null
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
  where customer_id = cid and status = 'confirmed' and reversed_at is null;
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
  perform public.refresh_customer_total_balance(cid);
  return coalesce(new, old);
end;
$$;

drop trigger if exists payments_refresh_wallet on public.payments;
create trigger payments_refresh_wallet
  after insert or delete or update of status, amount, reversed_at on public.payments
  for each row execute function public.refresh_wallet_credit();

drop trigger if exists payments_sync_invoice on public.payments;
create trigger payments_sync_invoice
  after insert or update of status, amount, invoice_id, reversed_at on public.payments
  for each row execute function public.sync_invoice_from_payment();

create or replace function public.admin_save_submission_ocr(
  p_submission_id uuid,
  p_ocr_ref text,
  p_ocr_amount numeric,
  p_ocr_date text,
  p_ocr_receiver text,
  p_ocr_confidence numeric,
  p_ocr_raw_text text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  sub public.payment_submissions%rowtype;
  norm text;
  flags jsonb := '[]'::jsonb;
  matched uuid;
  dup_pay uuid;
  dup_sub uuid;
  bill public.invoices%rowtype;
  open_due numeric;
  next_status text;
begin
  if not public.can_review_payments() then
    raise exception 'Only billing staff can save OCR results.';
  end if;
  select * into sub from public.payment_submissions where id = p_submission_id for update;
  if not found then
    raise exception 'Submission not found.';
  end if;
  if sub.status = 'approved' or sub.approved_payment_id is not null then
    raise exception 'This submission is already approved.';
  end if;

  norm := public.normalize_gcash_ref(coalesce(nullif(btrim(p_ocr_ref), ''), sub.submitted_ref));

  if norm is not null then
    select r.id into matched
    from public.gcash_refs r
    where r.ref_number = norm and r.duplicate_flag = false
    order by r.created_at
    limit 1;
    if matched is not null then
      flags := flags || '["gcash_ref_matched"]'::jsonb;
    end if;

    select p.id into dup_pay
    from public.payments p
    where public.normalize_gcash_ref(p.reference_no) = norm
      and p.reversed_at is null
      and p.status <> 'rejected'
    order by p.submitted_at
    limit 1;
    if dup_pay is not null then
      flags := flags || '["duplicate_reference"]'::jsonb;
    end if;

    select s.id into dup_sub
    from public.payment_submissions s
    where s.id <> sub.id
      and s.status not in ('rejected', 'cancelled')
      and public.normalize_gcash_ref(coalesce(s.ocr_ref, s.submitted_ref)) = norm
    order by s.created_at
    limit 1;
    if dup_sub is not null then
      flags := flags || '["duplicate_reference"]'::jsonb;
    end if;
  end if;

  if sub.invoice_id is not null then
    select * into bill from public.invoices where id = sub.invoice_id;
    open_due := coalesce(bill.amount, 0) + coalesce(bill.previous_balance, 0);
  elsif sub.customer_id is not null then
    select coalesce(sum(greatest(
      coalesce(i.amount, 0) + coalesce(i.previous_balance, 0) - coalesce((
        select sum(p.amount) from public.payments p
        where p.invoice_id = i.id and p.status = 'confirmed' and p.reversed_at is null
      ), 0), 0)), 0)
    into open_due
    from public.invoices i
    where i.customer_id = sub.customer_id and i.status in ('unpaid', 'pending');
  end if;

  if p_ocr_amount is not null and open_due is not null and round(p_ocr_amount, 2) <> round(open_due, 2) then
    flags := flags || '["amount_mismatch"]'::jsonb;
  end if;
  if coalesce(p_ocr_confidence, 0) < 0.70 then
    flags := flags || '["low_confidence"]'::jsonb;
  end if;

  if flags @> '["duplicate_reference"]'::jsonb then
    next_status := 'duplicate';
  elsif flags ?| array['amount_mismatch', 'low_confidence'] then
    next_status := 'needs_review';
  else
    next_status := 'ocr_processed';
  end if;

  update public.payment_submissions
  set ocr_ref = norm,
      ocr_amount = p_ocr_amount,
      ocr_date = nullif(btrim(coalesce(p_ocr_date, '')), ''),
      ocr_receiver = nullif(btrim(coalesce(p_ocr_receiver, '')), ''),
      ocr_confidence = p_ocr_confidence,
      ocr_raw_text = left(coalesce(p_ocr_raw_text, ''), 8000),
      ocr_flags = flags,
      matched_gcash_ref_id = matched,
      duplicate_payment_id = dup_pay,
      duplicate_of_submission_id = dup_sub,
      duplicate_flag = flags @> '["duplicate_reference"]'::jsonb,
      ocr_status = 'done',
      status = next_status
  where id = sub.id;

  return json_build_object('ok', true, 'status', next_status, 'flags', flags, 'ocr_ref', norm);
end;
$$;

create or replace function public.admin_review_payment_submission(
  p_submission_id uuid,
  p_action text,
  p_note text default null,
  p_invoice_id uuid default null,
  p_amount numeric default null,
  p_reference text default null
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  sub public.payment_submissions%rowtype;
  bill public.invoices%rowtype;
  norm text;
  pay_id uuid;
  actor text := coalesce(nullif(auth.jwt() ->> 'email', ''), 'admin');
  v_no text;
  v_seq bigint;
  v_last bigint;
  v_called boolean;
begin
  if not public.can_review_payments() then
    raise exception 'Only billing staff can review a payment submission.';
  end if;
  if p_action not in ('approve', 'reject', 'needs_review') then
    raise exception 'Choose approve, reject, or needs review.';
  end if;

  select * into sub from public.payment_submissions where id = p_submission_id for update;
  if not found then
    raise exception 'Submission not found.';
  end if;

  if p_action in ('reject', 'needs_review') then
    if sub.status = 'approved' or sub.approved_payment_id is not null then
      raise exception 'An approved submission cannot be changed here.';
    end if;
    update public.payment_submissions
    set status = case when p_action = 'reject' then 'rejected' else 'needs_review' end,
        review_note = nullif(btrim(coalesce(p_note, '')), ''),
        review_notes = nullif(btrim(coalesce(p_note, '')), ''),
        reviewed_by = actor,
        reviewed_at = now()
    where id = sub.id;
    return json_build_object('ok', true, 'status', case when p_action = 'reject' then 'rejected' else 'needs_review' end);
  end if;

  if sub.status = 'approved' or sub.approved_payment_id is not null then
    raise exception 'This submission is already approved.';
  end if;
  if sub.customer_id is null then
    raise exception 'Link a subscriber before approving.';
  end if;

  norm := public.normalize_gcash_ref(coalesce(nullif(btrim(p_reference), ''), sub.ocr_ref, sub.submitted_ref));
  if norm is null then
    raise exception 'A reference number is required.';
  end if;
  if exists (
    select 1 from public.payments p
    where public.normalize_gcash_ref(p.reference_no) = norm
      and p.reversed_at is null
      and p.status <> 'rejected'
  ) then
    raise exception 'This reference number is already posted.';
  end if;

  if p_invoice_id is not null then
    select * into bill from public.invoices where id = p_invoice_id and customer_id = sub.customer_id for update;
  elsif sub.invoice_id is not null then
    select * into bill from public.invoices where id = sub.invoice_id and customer_id = sub.customer_id for update;
  else
    select * into bill
    from public.invoices
    where customer_id = sub.customer_id and status in ('unpaid', 'pending')
    order by due_date nulls last, period
    limit 1
    for update;
  end if;
  if bill.id is null then
    raise exception 'Choose an open bill before approving.';
  end if;
  if coalesce(p_amount, sub.ocr_amount, sub.submitted_amount) is null
     or coalesce(p_amount, sub.ocr_amount, sub.submitted_amount) <= 0 then
    raise exception 'Enter the verified amount.';
  end if;

  insert into public.payments (
    invoice_id, customer_id, amount, method, reference_no, status, source,
    confirmed_by, confirmed_at, proof_path, notes
  ) values (
    bill.id, sub.customer_id, coalesce(p_amount, sub.ocr_amount, sub.submitted_amount),
    'gcash', norm, 'confirmed', case when sub.channel = 'portal' then 'website' else 'admin' end,
    actor, now(), sub.screenshot_path, nullif(btrim(coalesce(p_note, '')), '')
  )
  returning id into pay_id;

  if sub.matched_gcash_ref_id is not null then
    update public.gcash_refs
    set status = 'processed', payment_id = pay_id
    where id = sub.matched_gcash_ref_id and payment_id is null;
  end if;

  perform pg_advisory_xact_lock(hashtext('fiberbro_receipt_no'));
  select last_value, is_called into v_last, v_called from public.receipt_no_seq;
  v_seq := coalesce((
    select max(substring(receipt_no from '([0-9]+)$')::bigint)
    from public.receipt_docs
    where receipt_no ~ '^FB-RCPT-[0-9]+$'
  ), 0);
  if coalesce(v_called, false) then
    v_seq := greatest(v_seq, coalesce(v_last, 0));
  else
    v_seq := greatest(v_seq, coalesce(v_last, 1) - 1);
  end if;
  if v_seq < 1 then
    perform setval('public.receipt_no_seq', 1, false);
  else
    perform setval('public.receipt_no_seq', v_seq, true);
  end if;
  v_no := 'FB-RCPT-' || lpad(nextval('public.receipt_no_seq')::text, 6, '0');
  insert into public.receipt_docs (
    receipt_no, customer_id, invoice_id, kind, amount, created_by, payment_id, reference_no, gcash_ref_id
  ) values (
    v_no, sub.customer_id, bill.id, 'receipt', coalesce(p_amount, sub.ocr_amount, sub.submitted_amount),
    actor, pay_id, norm, sub.matched_gcash_ref_id
  );

  perform public.refresh_customer_total_balance(sub.customer_id);

  update public.payment_submissions
  set status = 'approved',
      invoice_id = bill.id,
      approved_payment_id = pay_id,
      review_note = nullif(btrim(coalesce(p_note, '')), ''),
      review_notes = nullif(btrim(coalesce(p_note, '')), ''),
      reviewed_by = actor,
      reviewed_at = now()
  where id = sub.id;

  return json_build_object('ok', true, 'status', 'approved', 'payment_id', pay_id, 'receipt_no', v_no);
end;
$$;

create or replace function public.admin_reverse_payment(p_payment_id uuid, p_reason text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  pay public.payments%rowtype;
  actor text := coalesce(nullif(auth.jwt() ->> 'email', ''), 'admin');
begin
  if public.staff_access_role() not in ('super_admin', 'billing_staff') then
    raise exception 'Only a super admin or billing staff can reverse a payment.';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Enter a reversal reason.';
  end if;
  select * into pay from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'Payment not found.';
  end if;
  if pay.reversed_at is not null then
    raise exception 'This payment is already reversed.';
  end if;

  update public.payments
  set reversed_at = now(),
      reversed_by = actor,
      reversal_reason = btrim(p_reason)
  where id = pay.id;

  if pay.invoice_id is not null then
    perform public.apply_invoice_payment_state(pay.invoice_id);
  end if;
  perform public.refresh_customer_total_balance(pay.customer_id);

  update public.receipt_docs
  set voided = true, voided_at = now(), void_reason = btrim(p_reason)
  where payment_id = pay.id and voided = false;

  update public.payment_submissions
  set review_note = 'Payment reversed: ' || btrim(p_reason),
      review_notes = 'Payment reversed: ' || btrim(p_reason),
      reviewed_by = actor,
      reviewed_at = now()
  where approved_payment_id = pay.id;

  return json_build_object('ok', true, 'payment_id', pay.id);
end;
$$;

revoke all on function public.can_review_payments() from public;
revoke all on function public.refresh_customer_total_balance(uuid) from public;
revoke all on function public.admin_save_submission_ocr(uuid, text, numeric, text, text, numeric, text) from public;
revoke all on function public.admin_review_payment_submission(uuid, text, text, uuid, numeric, text) from public;
revoke all on function public.admin_reverse_payment(uuid, text) from public;
grant execute on function public.can_review_payments() to authenticated;
grant execute on function public.admin_save_submission_ocr(uuid, text, numeric, text, text, numeric, text) to authenticated;
grant execute on function public.admin_review_payment_submission(uuid, text, text, uuid, numeric, text) to authenticated;
grant execute on function public.admin_reverse_payment(uuid, text) to authenticated;
