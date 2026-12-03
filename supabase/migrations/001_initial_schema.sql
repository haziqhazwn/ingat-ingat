create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null, -- 'mum' or 'family'
  telegram_chat_id text, -- set when they link via bot
  link_code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null, -- 'bil_utiliti', 'rumah', 'kereta', 'duit_kutu', 'derma', 'lain-lain'
  amount numeric, -- in RM
  due_date date,
  recurrence text, -- e.g. 'setiap_bulan', 'setiap_jumaat', null for one-time
  status text not null default 'belum_bayar', -- 'belum_bayar', 'sudah_bayar', 'lewat'
  source_image_url text, -- Supabase storage path
  ai_explanation jsonb,
  confidence text, -- 'tinggi', 'sederhana', 'rendah'
  created_by uuid references public.family_members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reminders_sent (
  id uuid primary key default gen_random_uuid(),
  item_id uuid references public.items (id),
  member_id uuid references public.family_members (id),
  reminder_type text not null, -- '3_hari_sebelum', 'hari_ini', 'lewat'
  sent_at timestamptz not null default now()
);

alter table public.family_members enable row level security;
alter table public.items enable row level security;
alter table public.reminders_sent enable row level security;

create policy "family_members_full_access_authenticated"
  on public.family_members
  for all
  to authenticated
  using (true)
  with check (true);

create policy "items_full_access_authenticated"
  on public.items
  for all
  to authenticated
  using (true)
  with check (true);

create policy "reminders_sent_full_access_authenticated"
  on public.reminders_sent
  for all
  to authenticated
  using (true)
  with check (true);

insert into storage.buckets (id, name, public)
values ('letters', 'letters', false)
on conflict (id) do nothing;
