-- Review before applying. This file is not applied by the pull request.
-- Store the selected semi-monthly cutoff when staff approve a payment submission.

drop function if exists public.admin_review_payment_submission(uuid, text, text, uuid, numeric, text);

create or replace function public.admin_review_payment_submission(
  p_submission_id uuid,
  p_action text,
  p_note text default null,
  p_invoice_id uuid default null,
  p_amount numeric default null,
  p_reference text default null,
  p_cutoff text default null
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
  v_cutoff text;
  manila_now timestamp;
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

  v_cutoff := nullif(btrim(coalesce(p_cutoff, '')), '');
  if v_cutoff is null then
    manila_now := now() at time zone 'Asia/Manila';
    v_cutoff := to_char(manila_now, 'YYYY-MM') || case
      when extract(day from manila_now) <= 15 then ' 1-15'
      else ' 16-end'
    end;
  end if;

  insert into public.payments (
    invoice_id, customer_id, amount, method, reference_no, status, source,
    confirmed_by, confirmed_at, proof_path, notes, cutoff
  ) values (
    bill.id, sub.customer_id, coalesce(p_amount, sub.ocr_amount, sub.submitted_amount),
    'gcash', norm, 'confirmed', case when sub.channel = 'portal' then 'website' else 'admin' end,
    actor, now(), sub.screenshot_path, nullif(btrim(coalesce(p_note, '')), ''), v_cutoff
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

  return json_build_object('ok', true, 'status', 'approved', 'payment_id', pay_id, 'receipt_no', v_no, 'cutoff', v_cutoff);
end;
$$;

revoke all on function public.admin_review_payment_submission(uuid, text, text, uuid, numeric, text, text) from public;
grant execute on function public.admin_review_payment_submission(uuid, text, text, uuid, numeric, text, text) to authenticated;
