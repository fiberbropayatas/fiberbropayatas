-- Receipt views can resolve the stored payment proof before the logbook screenshot.
-- Does not change payment rows or stored files.

create or replace function public.portal_receipt(token text, p_logbook uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  cust public.customers%rowtype;
  rowlog public.virtual_logbook%rowtype;
  bill_amount numeric;
  paid_sum numeric;
  v_proof text;
  v_file public.payment_proof_files%rowtype;
  v_image text;
  v_type text;
begin
  cust := public.portal_customer(token);
  select * into rowlog from public.virtual_logbook
  where id = p_logbook and customer_id = cust.id and status = 'processed';
  if not found then
    raise exception 'Receipt was not found.';
  end if;
  select i.amount into bill_amount
  from public.payments p
  join public.invoices i on i.id = p.invoice_id
  where p.id = rowlog.payment_id;
  select coalesce(sum(amount), 0) into paid_sum
  from public.payments
  where invoice_id = (
    select invoice_id from public.payments where id = rowlog.payment_id
  ) and status = 'confirmed';
  select p.proof_path into v_proof from public.payments p where p.id = rowlog.payment_id;
  v_image := rowlog.image_base64;
  v_type := coalesce(rowlog.content_type, 'image/jpeg');
  if coalesce(v_proof, '') ~ '^proof-file:[0-9a-f-]{36}$' then
    select * into v_file
    from public.payment_proof_files
    where id = substring(v_proof from 12)::uuid
      and customer_id = cust.id
    limit 1;
    if v_file.id is not null and coalesce(v_file.image_base64, '') <> '' then
      v_image := v_file.image_base64;
      v_type := coalesce(v_file.content_type, 'image/jpeg');
    end if;
  end if;
  return json_build_object(
    'ok', true,
    'name', coalesce(rowlog.client_name, cust.name),
    'account_number', cust.account_number,
    'date', rowlog.collection_date,
    'reference', rowlog.gcash_ref,
    'month', rowlog.period_label,
    'amount', rowlog.amount,
    'balance', coalesce(bill_amount, 0) - coalesce(paid_sum, 0),
    'cutoff', rowlog.cutoff,
    'proof_path', v_proof,
    'image_base64', v_image,
    'content_type', v_type
  );
end;
$$;

create or replace function public.receipt_by_token(p_token text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_receipt public.receipt_docs%rowtype;
  v_customer public.customers%rowtype;
  v_proof text;
  v_image text;
  v_type text;
  v_file public.payment_proof_files%rowtype;
begin
  if coalesce(p_token, '') !~ '^[a-f0-9]{64}$' then
    return null;
  end if;
  select r.* into v_receipt
  from public.receipt_links l
  join public.receipt_docs r on r.id = l.receipt_id
  where l.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and l.expires_at > now()
    and r.kind = 'receipt'
    and r.voided = false
  limit 1;
  if v_receipt.id is null then
    return null;
  end if;
  select * into v_customer from public.customers where id = v_receipt.customer_id;
  if v_receipt.payment_id is not null then
    select p.proof_path into v_proof from public.payments p where p.id = v_receipt.payment_id;
  end if;
  if v_receipt.logbook_id is not null then
    select l.image_base64, coalesce(l.content_type, 'image/jpeg')
      into v_image, v_type
    from public.virtual_logbook l
    where l.id = v_receipt.logbook_id;
    if v_proof is null then
      select p.proof_path into v_proof
      from public.virtual_logbook l
      join public.payments p on p.id = l.payment_id
      where l.id = v_receipt.logbook_id;
    end if;
  end if;
  if coalesce(v_proof, '') ~ '^proof-file:[0-9a-f-]{36}$' then
    select * into v_file
    from public.payment_proof_files
    where id = substring(v_proof from 12)::uuid
    limit 1;
    if v_file.id is not null and coalesce(v_file.image_base64, '') <> '' then
      v_image := v_file.image_base64;
      v_type := coalesce(v_file.content_type, 'image/jpeg');
    end if;
  end if;
  return json_build_object(
    'receipt_no', v_receipt.receipt_no,
    'amount', v_receipt.amount,
    'reference_no', v_receipt.reference_no,
    'created_at', v_receipt.created_at,
    'account', v_customer.account_number,
    'proof_path', v_proof,
    'image_base64', v_image,
    'content_type', v_type
  );
end;
$$;
