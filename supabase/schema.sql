-- Выполните этот SQL один раз в Supabase -> SQL Editor
create table if not exists public.bookings (
  id text primary key,
  restaurant_id text not null,
  table_id text not null,
  date text not null,
  time text not null,
  name text not null,
  phone text not null default '',
  guests integer not null default 1,
  status text not null check (status in ('booked', 'seated', 'done', 'cancelled')),
  created_at timestamptz not null default now(),
  seated_at timestamptz
);

create index if not exists idx_bookings_rest_date
  on public.bookings (restaurant_id, date);

create index if not exists idx_bookings_status
  on public.bookings (status);
