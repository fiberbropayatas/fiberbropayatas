-- Review before applying. This file is not applied by the pull request.
-- When a logbook row is confirmed, write one receipt_docs row.
-- Existing receipt rows are not changed or deleted. Nothing is sent.

alter table public.receipt_docs add column if not exists logbook_id uuid references public.virtual_logbook (id);
alter table public.receipt_docs add column if not exists gcash_ref_id uuid references public.gcash_refs (id);
alter table public.receipt_docs add column if not exists payment_id uuid references public.payments (id);
alter table public.receipt_docs add column if not exists reference_no text;

create unique index if not exists receipt_docs_logbook_uidx
  on public.receipt_docs (logbook_id)
  where logbook_id is not null;

create unique index if not exists receipt_docs_payment_uidx
  on public.receipt_docs (payment_id)
  where payment_id is not null;

create or replace function public.auto_match_logbook(p_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  rowlog public.virtual_logbook%rowtype;
  refrow public.gcash_refs%rowtype;
  norm text;
  reason text := 'Ref not found';
  open_invoice uuid;
  remaining numeric;
  pay_id uuid;
  cust_name text;
  already uuid;
  v_no text;
  v_seq bigint;
  v_last bigint;
  v_called boolean;
begin
  select * into rowlog from public.virtual_logbook where id = p_id for update;
  if not found then
    return 'missing';
  end if;
  if rowlog.status = 'processed' then
    return 'processed';
  end if;

  norm := public.normalize_gcash_ref(rowlog.gcash_ref);
  if norm is null then
    update public.virtual_logbook set match_reason = 'Ref not found', status = 'unmatched' where id = p_id;
    return 'Ref not found';
  end if;

  select l.id into already
  from public.virtual_logbook l
  where l.id <> p_id
    and l.status = 'processed'
    and public.normalize_gcash_ref(l.gcash_ref) = norm
  limit 1;
  if already is not null then
    update public.virtual_logbook set match_reason = 'Duplicate ref', status = 'unmatched' where id = p_id;
    return 'Duplicate ref';
  end if;

  select * into refrow
  from public.gcash_refs r
  where r.ref_number = norm
    and r.duplicate_flag = false
    and r.status in ('unmatched', 'matched')
    and r.payment_id is null
  order by r.created_at
  limit 1
  for update;

  if not found then
    if exists (
      select 1 from public.gcash_refs r
      where r.ref_number = norm and (r.duplicate_flag or r.status = 'processed' or r.payment_id is not null)
    ) then
      reason := 'Duplicate ref';
    else
      reason := 'Ref not found';
    end if;
    update public.virtual_logbook set match_reason = reason, status = 'unmatched', gcash_ref = norm where id = p_id;
    return reason;
  end if;

  if round(refrow.amount, 2) <> round(coalesce(rowlog.amount, -1), 2) then
    update public.virtual_logbook set match_reason = 'Amount not matched', status = 'unmatched', gcash_ref = norm where id = p_id;
    return 'Amount not matched';
  end if;
  if rowlog.collection_date is null or refrow.txn_date <> rowlog.collection_date then
    update public.virtual_logbook set match_reason = 'Date not matched', status = 'unmatched', gcash_ref = norm where id = p_id;
    return 'Date not matched';
  end if;

  if rowlog.customer_id is null and rowlog.client_name is not null then
    update public.virtual_logbook l
    set customer_id = (
      select c.id from public.customers c
      where lower(btrim(c.name)) = lower(btrim(rowlog.client_name))
      order by c.created_at
      limit 1
    )
    where l.id = p_id
      and l.customer_id is null;
    select * into rowlog from public.virtual_logbook where id = p_id;
    if rowlog.status = 'processed' then
      return 'processed';
    end if;
  end if;

  if rowlog.customer_id is null then
    update public.virtual_logbook set match_reason = 'Ref not found', status = 'unmatched', gcash_ref = norm where id = p_id;
    return 'Ref not found';
  end if;

  select i.id, i.amount - coalesce((
    select sum(p.amount) from public.payments p
    where p.invoice_id = i.id and p.status = 'confirmed'
  ), 0)
  into open_invoice, remaining
  from public.invoices i
  where i.customer_id = rowlog.customer_id
    and i.status in ('unpaid', 'pending')
  order by i.due_date nulls last, i.period
  limit 1;

  if open_invoice is null or remaining <= 0 then
    update public.virtual_logbook set match_reason = 'No open bill', status = 'unmatched', gcash_ref = norm where id = p_id;
    return 'No open bill';
  end if;

  if rowlog.payment_id is not null then
    update public.payments
    set status = 'confirmed',
        confirmed_by = coalesce(confirmed_by, 'auto-match'),
        confirmed_at = coalesce(confirmed_at, now()),
        cutoff = public.collection_cutoff(rowlog.collection_date),
        reference_no = norm,
        amount = rowlog.amount,
        invoice_id = open_invoice
    where id = rowlog.payment_id
    returning id into pay_id;
  else
    insert into public.payments (
      invoice_id, customer_id, amount, method, reference_no, status, source,
      confirmed_by, confirmed_at, cutoff
    ) values (
      open_invoice, rowlog.customer_id, rowlog.amount, coalesce(nullif(rowlog.mode, ''), 'gcash'),
      norm, 'confirmed', case when rowlog.source = 'portal' then 'website' else 'admin' end,
      'auto-match', now(), public.collection_cutoff(rowlog.collection_date)
    )
    returning id into pay_id;
  end if;

  update public.gcash_refs
  set status = 'processed', payment_id = pay_id
  where id = refrow.id;

  select name into cust_name from public.customers where id = rowlog.customer_id;
  update public.virtual_logbook
  set status = 'processed',
      match_reason = null,
      payment_id = pay_id,
      gcash_ref_id = refrow.id,
      gcash_ref = norm,
      processed_at = now(),
      cutoff = public.collection_cutoff(collection_date),
      client_name = coalesce(client_name, cust_name),
      unique_code = coalesce(unique_code, to_char(collection_date, 'YYYYMMDD') || '-' || coalesce(client_name, '') || '-' || coalesce(mode, '') || '-' || amount::text || '-' || norm || '-' || coalesce(public.collection_cutoff(collection_date), ''))
  where id = p_id;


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
  begin
    insert into public.receipt_docs (
      receipt_no, customer_id, invoice_id, kind, amount, created_by,
      logbook_id, gcash_ref_id, payment_id, reference_no
    ) values (
      v_no, rowlog.customer_id, open_invoice, 'receipt', coalesce(rowlog.amount, 0), 'auto-match',
      p_id, refrow.id, pay_id, norm
    )
    on conflict (logbook_id) where logbook_id is not null do nothing;
  exception when unique_violation then
    null;
  end;

  return 'processed';

end;
$$;

