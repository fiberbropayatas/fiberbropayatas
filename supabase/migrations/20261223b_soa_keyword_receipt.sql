-- Review before applying. This file is not applied by the pull request.
-- Private receipt links and lookup helpers for the allowlisted SOA keyword
-- reply and the allowlisted receipt send. No customer rows are deleted.

create table if not exists public.receipt_links (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references public.receipt_docs (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.receipt_links enable row level security;
revoke all on table public.receipt_links from public, anon, authenticated;

create or replace function public.messenger_soa_for_psid(p_secret text, p_psid text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer public.customers%rowtype;
  v_invoice public.invoices%rowtype;
begin
  if not public.soa_secret_ok(p_secret) then
    raise exception 'Not allowed';
  end if;
  select * into v_customer
  from public.customers
  where messenger_psid = left(coalesce(p_psid, ''), 40)
    and stage is distinct from 'archived'
  limit 1;
  if v_customer.id is null then
    return json_build_object('status', 'no_match');
  end if;
  select * into v_invoice
  from public.invoices
  where customer_id = v_customer.id
    and status in ('unpaid', 'pending')
  order by due_date desc nulls last, created_at desc
  limit 1;
  if v_invoice.id is null then
    return json_build_object('status', 'no_bill', 'account', v_customer.account_number);
  end if;
  return json_build_object(
    'status', 'ok',
    'invoice_id', v_invoice.id,
    'bill_number', v_invoice.bill_number,
    'account', v_customer.account_number,
    'period', v_invoice.period,
    'amount', v_invoice.amount,
    'previous_balance', v_invoice.previous_balance,
    'due', v_invoice.due_date,
    'match', v_customer.messenger_match
  );
end;
$$;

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
    'receipt_no', v_receipt.receipt_no,
    'amount', v_receipt.amount,
    'created_at', v_receipt.created_at,
    'account', v_customer.account_number,
    'messenger_psid', v_customer.messenger_psid,
    'messenger_last_interaction_at', v_customer.messenger_last_interaction_at
  );
end;
$$;

create or replace function public.issue_receipt_token(p_receipt uuid, p_secret text default null)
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
  if not exists (
    select 1 from public.receipt_docs
    where id = p_receipt and kind = 'receipt' and voided = false
  ) then
    raise exception 'Receipt not found';
  end if;
  raw := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.receipt_links (receipt_id, token_hash, expires_at)
  values (p_receipt, encode(extensions.digest(raw, 'sha256'), 'hex'), now() + interval '45 days');
  return raw;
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
  return json_build_object(
    'receipt_no', v_receipt.receipt_no,
    'amount', v_receipt.amount,
    'reference_no', v_receipt.reference_no,
    'created_at', v_receipt.created_at,
    'account', v_customer.account_number
  );
end;
$$;

revoke all on function public.messenger_soa_for_psid(text, text) from public;
revoke all on function public.receipt_for_send(uuid, uuid, uuid) from public;
revoke all on function public.issue_receipt_token(uuid, text) from public;
revoke all on function public.receipt_by_token(text) from public;
grant execute on function public.messenger_soa_for_psid(text, text) to anon, authenticated;
grant execute on function public.receipt_for_send(uuid, uuid, uuid) to authenticated;
grant execute on function public.issue_receipt_token(uuid, text) to anon, authenticated;
grant execute on function public.receipt_by_token(text) to anon, authenticated;
