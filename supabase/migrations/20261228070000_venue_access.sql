-- How a player gets in: the gate code and access instructions a venue gives ENKORT.
-- Kept in its own server-only table (no policies), never on the public venue row: it is shown only to a player who has paid for a booking.
create table if not exists public.venue_access (
  venue_id text primary key references public.venues (id) on delete cascade,
  code text check (code is null or char_length(code) <= 40),
  notes text check (notes is null or char_length(notes) <= 1200),
  updated_at timestamptz not null default now()
);
alter table public.venue_access enable row level security;
