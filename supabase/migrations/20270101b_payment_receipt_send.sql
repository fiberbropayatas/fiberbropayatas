-- Assign an FB-RCPT number to one confirmed payment when staff opens or sends it.
-- Uses the existing receipt_no_seq. Does not change payment amounts or stored proofs.

create or replace function public.ensure_payment_receipt(p_payment uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pay public.payments%rowtype;
  v_row public.receipt_docs%rowtype;
  v_no text;
  v_last bigint;
  v_called boolean;
  v_seq bigint;
begin
  if not public.is_admin() then
    raise exception 'Not allowed';
  end if;
  select * into v_pay from public.payments where id = p_payment;
  if v_pay.id is null then
    raise exception 'Payment was not found.';
  end if;
  if v_pay.status <> 'confirmed' or v_pay.reversed_at is not null then
    raise exception 'Only a confirmed payment can have a receipt.';
  end if;
  select * into v_row
  from public.receipt_docs
  where payment_id = p_payment and kind = 'receipt' and voided = false
  order by created_at desc
  limit 1;
  if v_row.id is not null then
    return json_build_object('ok', true, 'id', v_row.id, 'receipt_no', v_row.receipt_no, 'payment_id', p_payment);
  end if;
  perform pg_advisory_xact_lock(hashtext('fiberbro_receipt_no'));
  select last_value, is_called into v_last, v_called from public.receipt_no_seq;
  select max(substring(receipt_no from '([0-9]+)$')::bigint)
    into v_seq
  from public.receipt_docs
  where receipt_no ~ '^FB-RCPT-[0-9]+$';
  if v_seq is null then
    perform setval('public.receipt_no_seq', 1, false);
  elsif not v_called or v_last < v_seq then
    perform setval('public.receipt_no_seq', v_seq, true);
  end if;
  v_no := 'FB-RCPT-' || lpad(nextval('public.receipt_no_seq')::text, 6, '0');
  insert into public.receipt_docs (
    receipt_no, customer_id, invoice_id, kind, amount, created_by, payment_id, reference_no
  ) values (
    v_no, v_pay.customer_id, v_pay.invoice_id, 'receipt', coalesce(v_pay.amount, 0),
    coalesce(nullif(auth.jwt() ->> 'email', ''), 'admin'), p_payment, v_pay.reference_no
  )
  returning * into v_row;
  return json_build_object('ok', true, 'id', v_row.id, 'receipt_no', v_row.receipt_no, 'payment_id', p_payment);
exception
  when unique_violation then
    select * into v_row
    from public.receipt_docs
    where payment_id = p_payment and kind = 'receipt'
    order by created_at desc
    limit 1;
    if v_row.id is null then
      raise;
    end if;
    return json_build_object('ok', true, 'id', v_row.id, 'receipt_no', v_row.receipt_no, 'payment_id', p_payment);
end;
$$;

revoke all on function public.ensure_payment_receipt(uuid) from public, anon;
grant execute on function public.ensure_payment_receipt(uuid) to authenticated;

create or replace function public.receipt_for_send(
  p_receipt uuid default null,
  p_payment uuid default null,
  p_invoice uuid default null
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_receipt public.receipt_docs%rowtype;
  v_customer public.customers%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Not allowed';
  end if;
  if p_receipt is not null then
    select * into v_receipt from public.receipt_docs where id = p_receipt and kind = 'receipt';
  elsif p_payment is not null then
    select * into v_receipt
    from public.receipt_docs
    where payment_id = p_payment and kind = 'receipt' and voided = false
    order by created_at desc
    limit 1;
  elsif p_invoice is not null then
    select * into v_receipt
    from public.receipt_docs
    where invoice_id = p_invoice and kind = 'receipt' and voided = false
    order by created_at desc
    limit 1;
  end if;
  if v_receipt.id is null or v_receipt.voided then
    return json_build_object('status', 'not_found');
  end if;
  select * into v_customer from public.customers where id = v_receipt.customer_id;
  return json_build_object(
    'status', 'ok',
    'id', v_receipt.id,
    'invoice_id', v_receipt.invoice_id,
    'payment_id', v_receipt.payment_id,
    'receipt_no', v_receipt.receipt_no,
    'amount', v_receipt.amount,
    'reference_no', v_receipt.reference_no,
    'created_at', v_receipt.created_at,
    'account', v_customer.account_number,
    'name', v_customer.name,
    'messenger_psid', v_customer.messenger_psid,
    'messenger_last_interaction_at', v_customer.messenger_last_interaction_at
  );
end;
$$;

revoke all on function public.receipt_for_send(uuid, uuid, uuid) from public, anon;
grant execute on function public.receipt_for_send(uuid, uuid, uuid) to authenticated;
