-- Deleting a bill should also remove its reminder history, not be blocked by it.
-- Without ON DELETE CASCADE, any item that ever had a Telegram reminder sent
-- (reminders_sent row) fails to delete with a foreign-key violation.
alter table public.reminders_sent
  drop constraint reminders_sent_item_id_fkey;

alter table public.reminders_sent
  add constraint reminders_sent_item_id_fkey
  foreign key (item_id)
  references public.items (id)
  on delete cascade;
