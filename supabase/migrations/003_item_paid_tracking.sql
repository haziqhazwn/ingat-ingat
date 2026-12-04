-- 003_item_paid_tracking.sql
-- Track who marked an item as paid and when (from the Keluarga dashboard).

alter table public.items
  add column if not exists paid_by text,
  add column if not exists paid_at timestamptz;

comment on column public.items.paid_by is
  'Name of the family member who marked the item as paid.';
comment on column public.items.paid_at is
  'Timestamp when the item was marked as paid.';
