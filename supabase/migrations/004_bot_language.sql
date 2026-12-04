-- 004_bot_language.sql
-- Per-member Telegram bot language preference ('bm' or 'en', default 'bm').

alter table public.family_members
  add column if not exists language text default 'bm';
