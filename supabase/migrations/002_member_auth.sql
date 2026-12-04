-- 002_member_auth.sql
-- Per-member accounts for the Keluarga (family) area.

alter table public.family_members
  add column if not exists password text,
  add column if not exists phone text;

comment on column public.family_members.password is
  'Salted scrypt hash for anak (family) logins; NULL for members without an account.';
comment on column public.family_members.phone is
  'Optional contact phone for anak accounts.';
