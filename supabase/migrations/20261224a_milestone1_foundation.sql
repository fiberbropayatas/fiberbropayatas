-- Review before applying. This file is not applied by the pull request.
-- Milestone 1 foundation. No customer or financial rows are deleted.

-- Keep Disconnected, Newly Installed, Reconnected, and FREE when stage is active.
create or replace function public.enforce_customer_stage()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  old_n int;
  new_n int;
begin
  if new.stage is not distinct from old.stage then
    if old.stage = 'inquiry' and new.investor_id is not null then
      new.stage := 'in_progress';
    elsif old.stage = 'in_progress' and new.investor_id is null then
      new.stage := 'inquiry';
    end if;
  end if;

  if new.stage is distinct from old.stage then
    old_n := case old.stage
      when 'inquiry' then 1
      when 'in_progress' then 2
      when 'encoded' then 3
      when 'active' then 4
      else 0
    end;
    new_n := case new.stage
      when 'inquiry' then 1
      when 'in_progress' then 2
      when 'encoded' then 3
      when 'active' then 4
      else 0
    end;

    if coalesce(current_setting('fiberbro.allow_stage_jump', true), '') is distinct from '1' then
      if not (
        (old.stage = 'inquiry' and new.stage = 'in_progress')
        or (old.stage = 'in_progress' and new.stage = 'inquiry')
        or (new.stage = 'archived')
      ) and new_n <> old_n + 1 then
        raise exception 'Cannot move from % to %. Complete the previous stage first.', old.stage, new.stage;
      end if;
    end if;

    if new.stage = 'in_progress' and new.investor_id is null then
      raise exception 'Assign an investor before marking this customer in progress.';
    end if;
    if new.stage = 'inquiry' and old.stage is distinct from 'inquiry' and new.investor_id is not null then
      raise exception 'Clear the investor before moving this customer back to inquiry.';
    end if;
    if new.stage = 'encoded' and new.investor_id is null then
      raise exception 'Assign an investor before marking this customer encoded in MikroTik.';
    end if;
    if new.stage = 'active' and new.investor_id is null then
      raise exception 'Assign an investor before marking this customer active.';
    end if;

    insert into public.customer_stage_events (customer_id, stage, changed_by)
    values (
      new.id,
      new.stage,
      coalesce(nullif(auth.jwt() ->> 'email', ''), 'system')
    );
  end if;

  if new.stage is distinct from 'archived' and (
    new.account_status is null
    or new.account_status not in ('Newly Installed', 'Reconnected', 'FREE', 'Disconnected')
  ) then
    new.account_status := public.stage_label(new.stage);
  end if;
  new.email_address := coalesce(nullif(btrim(new.email_address), ''), nullif(btrim(new.email), ''));
  new.fb_account := coalesce(nullif(btrim(new.fb_account), ''), nullif(btrim(new.facebook_name), ''));
  return new;
end;
$$;

alter table public.customers add column if not exists preferred_notification_channel text default 'messenger';
alter table public.customers add column if not exists messenger_permission_status text default 'unknown';
alter table public.customers add column if not exists modem_brand text;
alter table public.customers add column if not exists mac_address text;
alter table public.customers add column if not exists modem_serial text;
alter table public.customers add column if not exists pin_loc text;
alter table public.customers add column if not exists latitude double precision;
alter table public.customers add column if not exists longitude double precision;
alter table public.customers add column if not exists landmark_picture text;
alter table public.customers add column if not exists house_picture text;
alter table public.customers add column if not exists modem_picture text;
alter table public.customers add column if not exists nap_picture text;

alter table public.customers drop constraint if exists customers_preferred_notification_channel_check;
alter table public.customers add constraint customers_preferred_notification_channel_check
  check (preferred_notification_channel is null or preferred_notification_channel in ('messenger', 'email', 'portal', 'none'));

alter table public.customers drop constraint if exists customers_messenger_permission_status_check;
alter table public.customers add constraint customers_messenger_permission_status_check
  check (messenger_permission_status is null or messenger_permission_status in ('unknown', 'opted_in', 'within_24h', 'outside_24h', 'opted_out'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'subscriber-photos',
  'subscriber-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists subscriber_photos_admin_read on storage.objects;
create policy subscriber_photos_admin_read on storage.objects
  for select to authenticated
  using (bucket_id = 'subscriber-photos' and public.is_admin());

drop policy if exists subscriber_photos_admin_insert on storage.objects;
create policy subscriber_photos_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'subscriber-photos' and public.is_admin());

drop policy if exists subscriber_photos_admin_update on storage.objects;
create policy subscriber_photos_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'subscriber-photos' and public.is_admin())
  with check (bucket_id = 'subscriber-photos' and public.is_admin());

-- Existing admins stay full-access through public.admins / is_admin().
alter table public.staff add column if not exists access_role text;
alter table public.staff drop constraint if exists staff_access_role_check;
alter table public.staff add constraint staff_access_role_check
  check (access_role is null or access_role in ('super_admin', 'billing_staff', 'collection_staff', 'technician'));

insert into public.perm_roles (name)
select role_name
from (values ('super_admin'), ('billing_staff'), ('collection_staff'), ('technician')) as roles(role_name)
where not exists (
  select 1 from public.perm_roles existing where lower(existing.name) = lower(roles.role_name)
);

create or replace function public.staff_access_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.is_admin() then 'super_admin'
    else coalesce(
      (
        select staff.access_role
        from public.staff
        where lower(staff.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
          and staff.active is distinct from false
        limit 1
      ),
      'none'
    )
  end;
$$;

revoke all on function public.staff_access_role() from public;
grant execute on function public.staff_access_role() to authenticated;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table if not exists public.payment_submissions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers (id),
  invoice_id uuid references public.invoices (id),
  channel text not null check (channel in ('messenger', 'portal')),
  screenshot_path text,
  submitted_ref text,
  submitted_amount numeric,
  submitted_date date,
  ocr_status text,
  ocr_payload jsonb,
  ocr_ref text,
  ocr_amount numeric,
  ocr_date date,
  ocr_sender text,
  ocr_recipient text,
  duplicate_flag boolean not null default false,
  matched_gcash_ref_id uuid,
  status text not null default 'submitted' check (status in (
    'submitted', 'ocr_processing', 'for_review', 'pending_clarification',
    'approved', 'rejected', 'duplicate_flagged', 'cancelled'
  )),
  reviewed_by text,
  reviewed_at timestamptz,
  review_notes text,
  idempotency_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.message_logs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers (id),
  channel text,
  direction text,
  message_type text,
  recipient_psid text,
  payload jsonb,
  provider_message_id text,
  status text,
  error_message text,
  created_at timestamptz not null default now()
);

create table if not exists public.reminder_queue (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers (id),
  invoice_id uuid references public.invoices (id),
  reminder_type text,
  scheduled_for timestamptz,
  channel text,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'cancelled', 'paused')),
  attempts integer not null default 0,
  last_error text,
  sent_at timestamptz,
  cancelled_reason text,
  idempotency_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.promise_to_pay (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers (id),
  invoice_id uuid references public.invoices (id),
  promised_amount numeric,
  promised_date date,
  remarks text,
  assigned_staff text,
  status text not null default 'open' check (status in ('open', 'kept', 'missed', 'rescheduled', 'cancelled')),
  follow_up_date date,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- public.tickets is the installation ticket table and allows one row per customer.
-- Subscriber service history uses support_tickets so installation tickets stay intact.
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id),
  subject text,
  details text,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.automation_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

insert into public.automation_settings (key, value) values
  ('reminders_enabled', 'off'),
  ('ocr_enabled', 'off'),
  ('messenger_send_enabled', 'off'),
  ('receipt_send_enabled', 'off'),
  ('ai_assistant_enabled', 'off'),
  ('ai_assistant_daily_cap', '0')
on conflict (key) do nothing;

create index if not exists payment_submissions_customer_idx on public.payment_submissions (customer_id, created_at desc);
create index if not exists payment_submissions_status_idx on public.payment_submissions (status, created_at desc);
create index if not exists message_logs_customer_idx on public.message_logs (customer_id, created_at desc);
create index if not exists reminder_queue_due_idx on public.reminder_queue (status, scheduled_for);
create index if not exists reminder_queue_customer_idx on public.reminder_queue (customer_id, created_at desc);
create index if not exists promise_to_pay_customer_idx on public.promise_to_pay (customer_id, created_at desc);
create index if not exists support_tickets_customer_idx on public.support_tickets (customer_id, created_at desc);

drop trigger if exists payment_submissions_touch on public.payment_submissions;
create trigger payment_submissions_touch before update on public.payment_submissions
  for each row execute function public.touch_updated_at();
drop trigger if exists reminder_queue_touch on public.reminder_queue;
create trigger reminder_queue_touch before update on public.reminder_queue
  for each row execute function public.touch_updated_at();
drop trigger if exists promise_to_pay_touch on public.promise_to_pay;
create trigger promise_to_pay_touch before update on public.promise_to_pay
  for each row execute function public.touch_updated_at();
drop trigger if exists support_tickets_touch on public.support_tickets;
create trigger support_tickets_touch before update on public.support_tickets
  for each row execute function public.touch_updated_at();

alter table public.payment_submissions enable row level security;
alter table public.message_logs enable row level security;
alter table public.reminder_queue enable row level security;
alter table public.promise_to_pay enable row level security;
alter table public.support_tickets enable row level security;
alter table public.automation_settings enable row level security;

revoke all on table public.payment_submissions from public, anon;
revoke all on table public.message_logs from public, anon;
revoke all on table public.reminder_queue from public, anon;
revoke all on table public.promise_to_pay from public, anon;
revoke all on table public.support_tickets from public, anon;
revoke all on table public.automation_settings from public, anon;

grant select, insert, update on table public.payment_submissions to authenticated;
grant select, insert, update on table public.message_logs to authenticated;
grant select, insert, update on table public.reminder_queue to authenticated;
grant select, insert, update on table public.promise_to_pay to authenticated;
grant select, insert, update on table public.support_tickets to authenticated;
grant select, insert, update on table public.automation_settings to authenticated;

drop policy if exists payment_submissions_admin on public.payment_submissions;
create policy payment_submissions_admin on public.payment_submissions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists message_logs_admin on public.message_logs;
create policy message_logs_admin on public.message_logs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists reminder_queue_admin on public.reminder_queue;
create policy reminder_queue_admin on public.reminder_queue
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists promise_to_pay_admin on public.promise_to_pay;
create policy promise_to_pay_admin on public.promise_to_pay
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists support_tickets_admin on public.support_tickets;
create policy support_tickets_admin on public.support_tickets
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists automation_settings_admin on public.automation_settings;
create policy automation_settings_admin on public.automation_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
