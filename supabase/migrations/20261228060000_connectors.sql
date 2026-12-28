-- Connectors: venues whose courts are booked in another system (Mindbody first), with ENKORT placing the booking there for the player.
-- Server only (no policies): read and written with the secret key.

-- Which outside system a venue's courts live in, and the ids ENKORT needs to book there. One row per venue.
create table if not exists public.venue_connections (
  venue_id text primary key references public.venues (id) on delete cascade,
  platform text not null check (platform in ('mindbody', 'perfectgym', 'clubspark', 'tennisbiz')),
  config jsonb not null default '{}',
  active boolean not null default false,
  created_at timestamptz not null default now()
);

-- The player's account in an outside system, made or found by ENKORT the first time they book there.
-- scope is the part of that system the account belongs to (a Mindbody site id, for example).
create table if not exists public.player_connections (
  player_id uuid not null references public.players (id) on delete cascade,
  platform text not null,
  scope text not null default '',
  external_id text not null,
  created_at timestamptz not null default now(),
  primary key (player_id, platform, scope)
);

-- Where a paid booking was placed in the venue's system, or why it could not be.
alter table public.bookings add column if not exists external_platform text;
alter table public.bookings add column if not exists external_ref text;
alter table public.bookings add column if not exists placed_at timestamptz;
alter table public.bookings add column if not exists place_error text;

alter table public.venue_connections enable row level security;
alter table public.player_connections enable row level security;
