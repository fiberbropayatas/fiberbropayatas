-- Review before applying. This file is not applied by the pull request.
-- Portal AI lookups and payment submission records. No customer rows are deleted.

create table if not exists public.ai_assistant_usage (
  day date primary key,
  used integer not null default 0
);

alter table public.ai_assistant_usage enable row level security;
revoke all on table public.ai_assistant_usage from public, anon, authenticated;

create or replace function public.ai_assistant_public_settings()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'enabled', coalesce((select value from public.automation_settings where key = 'ai_assistant_enabled'), 'off') = 'on',
    'daily_cap', coalesce((select value from public.automation_settings where key = 'ai_assistant_daily_cap'), '0')::integer
  );
$$;

create or replace function public.ai_assistant_take_slot()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  cap integer;
  used_now integer;
begin
  cap := coalesce((select value from public.automation_settings where key = 'ai_assistant_daily_cap'), '0')::integer;
  if cap <= 0 then
    return json_build_object('ok', false);
  end if;
  insert into public.ai_assistant_usage (day, used)
  values (current_date, 0)
  on conflict (day) do nothing;
  update public.ai_assistant_usage
  set used = used + 1
  where day = current_date and used < cap
  returning used into used_now;
  if used_now is null then
    return json_build_object('ok', false);
  end if;
  return json_build_object('ok', true, 'used', used_now);
end;
$$;

create or replace function public.portal_support_ticket(token text, p_details text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  cust public.customers%rowtype;
  new_id uuid;
begin
  cust := public.portal_customer(token);
  if length(btrim(coalesce(p_details, ''))) < 4 then
    raise exception 'Enter the problem details.';
  end if;
  insert into public.support_tickets (customer_id, subject, details, created_by)
  values (cust.id, 'Portal assistant', left(btrim(p_details), 500), 'portal')
  returning id into new_id;
  return json_build_object('ok', true, 'id', new_id);
end;
$$;

create or replace function public.portal_record_submission(
  token text,
  p_invoice uuid,
  p_amount numeric,
  p_reference text,
  p_proof text,
  p_key text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  cust public.customers%rowtype;
  new_id uuid;
begin
  cust := public.portal_customer(token);
  if p_invoice is not null and not exists (
    select 1 from public.invoices where id = p_invoice and customer_id = cust.id
  ) then
    raise exception 'Bill not found.';
  end if;
  insert into public.payment_submissions (
    customer_id, invoice_id, channel, screenshot_path, submitted_ref, submitted_amount,
    submitted_date, status, idempotency_key
  ) values (
    cust.id, p_invoice, 'portal', nullif(btrim(coalesce(p_proof, '')), ''),
    left(btrim(coalesce(p_reference, '')), 80), p_amount, current_date, 'submitted',
    left(btrim(coalesce(p_key, '')), 120)
  )
  on conflict (idempotency_key) do nothing
  returning id into new_id;
  return json_build_object('ok', true, 'id', new_id);
end;
$$;

create or replace function public.portal_payment_submissions(token text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  cust public.customers%rowtype;
begin
  cust := public.portal_customer(token);
  return coalesce((
    select json_agg(json_build_object(
      'id', s.id,
      'status', s.status,
      'submitted_ref', s.submitted_ref,
      'submitted_amount', s.submitted_amount,
      'submitted_date', s.submitted_date,
      'created_at', s.created_at
    ) order by s.created_at desc)
    from public.payment_submissions s
    where s.customer_id = cust.id and s.channel = 'portal'
  ), '[]'::json);
end;
$$;

revoke all on function public.ai_assistant_public_settings() from public;
revoke all on function public.ai_assistant_take_slot() from public;
revoke all on function public.portal_support_ticket(text, text) from public;
revoke all on function public.portal_record_submission(text, uuid, numeric, text, text, text) from public;
revoke all on function public.portal_payment_submissions(text) from public;
grant execute on function public.ai_assistant_public_settings() to anon, authenticated;
grant execute on function public.ai_assistant_take_slot() to anon, authenticated;
grant execute on function public.portal_support_ticket(text, text) to anon, authenticated;
grant execute on function public.portal_record_submission(text, uuid, numeric, text, text, text) to anon, authenticated;
grant execute on function public.portal_payment_submissions(text) to anon, authenticated;
