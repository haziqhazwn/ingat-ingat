-- Deleting a family member should not be blocked by rows that reference them.
-- History rows keep their data but lose attribution (created_by/member_id -> null).
alter table public.items
  drop constraint items_created_by_fkey;
alter table public.items
  add constraint items_created_by_fkey
  foreign key (created_by)
  references public.family_members (id)
  on delete set null;

alter table public.reminders_sent
  drop constraint reminders_sent_member_id_fkey;
alter table public.reminders_sent
  add constraint reminders_sent_member_id_fkey
  foreign key (member_id)
  references public.family_members (id)
  on delete set null;

alter table public.reminders
  drop constraint reminders_created_by_fkey;
alter table public.reminders
  add constraint reminders_created_by_fkey
  foreign key (created_by)
  references public.family_members (id)
  on delete set null;

alter table public.reminder_notifications
  drop constraint reminder_notifications_member_id_fkey;
alter table public.reminder_notifications
  add constraint reminder_notifications_member_id_fkey
  foreign key (member_id)
  references public.family_members (id)
  on delete set null;
