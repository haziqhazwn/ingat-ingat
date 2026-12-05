-- 007_reminder_notifications_type.sql
-- Align reminder_notifications naming with the spec (notification_type)
-- and backfill reminders.created_by with Mak's member id so that
-- "reminders for Mak" queries work for app- and Telegram-created rows.

alter table public.reminder_notifications
  rename column reminder_type to notification_type;

update public.reminders
  set created_by = (
    select fm.id
    from public.family_members fm
    where lower(fm.role) in ('mum', 'mak')
    order by fm.created_at asc
    limit 1
  )
  where created_by is null;
