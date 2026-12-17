-- Review before applying. This file is not applied by the pull request.
-- Replaces soa_due_today so the daily cron can walk every bill whose
-- invoice date is today. A bill is skipped when it was already sent or
-- is still sending, or when any attempt was logged today in Manila.
-- The manual Send SOA button does not use this function.

drop function if exists public.soa_due_today(text);
drop function if exists public.soa_due_today(text, integer, text);

create function public.soa_due_today(
  p_secret text,
  p_limit integer default 40,
  p_after text default ''
)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 40), 1), 40);
  v_after text := left(coalesce(p_after, ''), 40);
  v_today date := (timezone('Asia/Manila', now()))::date;
begin
  if not public.soa_secret_ok(p_secret) then
    raise exception 'Not allowed';
  end if;
  return coalesce((
    select json_agg(row_to_json(item) order by item.bill_number)
    from (
      select i.id, i.bill_number, i.amount, i.due_date, i.period, i.previous_balance, i.status,
             c.name, c.address, c.area, c.account_number, c.plan, c.plan_speed,
             c.due_date_number, c.messenger_psid, c.messenger_match
      from public.invoices i
      join public.customers c on c.id = i.customer_id
      where i.invoice_kind = 'monthly'
        and i.status in ('unpaid', 'pending')
        and i.due_date is not null
        and i.bill_number is not null
        and (i.due_date - 10) = v_today
        and (v_after = '' or i.bill_number > v_after)
        and not exists (
          select 1 from public.soa_sends s
          where s.invoice_id = i.id
            and (
              s.status in ('sending', 'sent')
              or (s.sent_at at time zone 'Asia/Manila')::date = v_today
            )
        )
      order by i.bill_number
      limit v_limit
    ) item
  ), '[]'::json);
end;
$$;

create index if not exists soa_sends_invoice_sent_at_idx
  on public.soa_sends (invoice_id, sent_at);

revoke all on function public.soa_due_today(text, integer, text) from public;
grant execute on function public.soa_due_today(text, integer, text) to anon, authenticated;
