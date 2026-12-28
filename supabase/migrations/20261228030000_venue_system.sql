-- ENKORT's own venue system: a venue that takes its court bookings on ENKORT.
-- The venue sets its courts, opening hours and prices, and blocks out time it is not selling. ENKORT holds a court for each booking.
-- All of these tables are server only (no policies): the site reads and writes them with the secret key after checking who is asking.

alter table public.venues add column if not exists managed boolean not null default false;

create table if not exists public.venue_courts (
  id uuid primary key default gen_random_uuid(),
  venue_id text not null references public.venues (id) on delete cascade,
  name text not null,
  surface text,
  indoor boolean not null default false,
  lights boolean not null default false,
  active boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists venue_courts_venue_idx on public.venue_courts (venue_id);

-- Opening hours and the price for an hour, per day of the week (0 = Sunday, in Melbourne time). Minutes past midnight, on the half hour.
-- A day can have several rows, for example off-peak until 5 pm and peak after.
create table if not exists public.venue_hours (
  id uuid primary key default gen_random_uuid(),
  venue_id text not null references public.venues (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  opens smallint not null check (opens between 0 and 1410 and opens % 30 = 0),
  closes smallint not null check (closes between 30 and 1440 and closes % 30 = 0),
  price_cents integer not null check (price_cents >= 0),
  check (closes > opens)
);
create index if not exists venue_hours_venue_idx on public.venue_hours (venue_id, weekday);

-- Time the venue is not selling on ENKORT: coaching, competition, maintenance. court_id null means every court.
create table if not exists public.venue_blocks (
  id uuid primary key default gen_random_uuid(),
  venue_id text not null references public.venues (id) on delete cascade,
  court_id uuid references public.venue_courts (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists venue_blocks_venue_idx on public.venue_blocks (venue_id, starts_at);

alter table public.bookings add column if not exists court_id uuid references public.venue_courts (id) on delete set null;
create index if not exists bookings_court_idx on public.bookings (court_id, starts_at);

alter table public.venue_courts enable row level security;
alter table public.venue_hours enable row level security;
alter table public.venue_blocks enable row level security;

-- Holds a court for a booking, or returns null if no court is free for that time.
-- One venue is handled at a time, so two players cannot be given the same court.
-- A booking that was started but not paid stops holding its court after 30 minutes.
create or replace function public.hold_court(
  p_venue text, p_player uuid, p_starts timestamptz, p_ends timestamptz, p_attempt uuid, p_court_cents integer, p_fee_cents integer
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_court uuid;
begin
  perform pg_advisory_xact_lock(hashtext('enkort-venue-' || p_venue));
  select id into v_id from public.bookings where attempt_id = p_attempt;
  if found then return v_id; end if;
  select c.id into v_court
  from public.venue_courts c
  where c.venue_id = p_venue and c.active
    and not exists (
      select 1 from public.bookings b
      where b.court_id = c.id and b.starts_at < p_ends and b.ends_at > p_starts
        and (b.status = 'paid' or (b.status = 'pending' and b.created_at > now() - interval '30 minutes')))
    and not exists (
      select 1 from public.venue_blocks k
      where k.venue_id = p_venue and (k.court_id is null or k.court_id = c.id) and k.starts_at < p_ends and k.ends_at > p_starts)
  order by c.sort, c.name
  limit 1;
  if v_court is null then return null; end if;
  insert into public.bookings (player_id, venue_id, court_id, starts_at, ends_at, court_cents, addons_cents, amount_cents, fee_cents, attempt_id)
  values (p_player, p_venue, v_court, p_starts, p_ends, p_court_cents, 0, p_court_cents, p_fee_cents, p_attempt)
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.hold_court(text, uuid, timestamptz, timestamptz, uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.hold_court(text, uuid, timestamptz, timestamptz, uuid, integer, integer) to service_role;
