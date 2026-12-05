-- 006_personal_reminders.sql
-- Personal (non-bill) reminders for Mak, e.g. "Hari Jadi Ajiq", "Jumpa doktor".

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  reminder_date date not null,
  created_by uuid references public.family_members (id),
  created_at timestamptz not null default now(),
  status text not null default 'aktif' -- 'aktif', 'selesai', 'terlepas'
);

-- Telegram notification history for personal reminders, so the cron job
-- never sends the same reminder milestone (7/3/1/0 days) twice per member.
create table if not exists public.reminder_notifications (
  id uuid primary key default gen_random_uuid(),
  reminder_id uuid not null references public.reminders (id) on delete cascade,
  member_id uuid references public.family_members (id),
  reminder_type text not null, -- '7_hari_sebelum', '3_hari_sebelum', '1_hari_sebelum', 'hari_ini'
  sent_at timestamptz not null default now()
);

create unique index if not exists reminder_notifications_dedupe
  on public.reminder_notifications (reminder_id, member_id, reminder_type);

alter table public.reminders enable row level security;
alter table public.reminder_notifications enable row level security;

create policy "reminders_full_access_authenticated"
  on public.reminders
  for all
  to authenticated
  using (true)
  with check (true);

create policy "reminder_notifications_full_access_authenticated"
  on public.reminder_notifications
  for all
  to authenticated
  using (true)
  with check (true);

grant select, insert, update, delete on public.reminders
  to service_role, anon, authenticated;

grant select, insert, update, delete on public.reminder_notifications
  to service_role, anon, authenticated;
