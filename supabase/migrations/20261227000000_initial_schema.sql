-- ENKORT initial schema. Money is stored in cents (AUD). Row level security is on for every table.
-- Anything without a policy below can only be read or written by the server (service role key).

create table public.venues (
  id text primary key,
  name text not null,
  suburb text not null,
  area text,
  price_cents integer check (price_cents >= 0),
  price_note text,
  info text,
  blurb text,
  also text[] not null default '{}',
  booking_url text,
  lat double precision not null,
  lng double precision not null,
  active boolean not null default true,
  claimed_by uuid references auth.users (id) on delete set null,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.venue_addons (
  id uuid primary key default gen_random_uuid(),
  venue_id text not null references public.venues (id) on delete cascade,
  name text not null,
  price_cents integer not null check (price_cents >= 0),
  active boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
create index venue_addons_venue_idx on public.venue_addons (venue_id);

create table public.players (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  address text,
  lat double precision,
  lng double precision,
  marketing_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.venue_stripe_accounts (
  venue_id text primary key references public.venues (id) on delete cascade,
  stripe_account_id text not null unique,
  contact_email text,
  transfers_status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  player_id uuid references public.players (id) on delete set null,
  venue_id text not null references public.venues (id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled', 'refunded', 'failed')),
  court_cents integer not null check (court_cents >= 0),
  addons_cents integer not null default 0 check (addons_cents >= 0),
  amount_cents integer not null check (amount_cents >= 0),
  fee_cents integer not null check (fee_cents >= 0),
  addons jsonb not null default '[]',
  attempt_id uuid not null unique,
  stripe_payment_intent_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (amount_cents = court_cents + addons_cents)
);
create index bookings_player_idx on public.bookings (player_id, starts_at desc);
create index bookings_venue_idx on public.bookings (venue_id, starts_at);

create table public.venue_claims (
  id uuid primary key default gen_random_uuid(),
  venue_id text not null references public.venues (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  contact_name text not null,
  email text not null,
  phone text,
  role text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index venue_claims_venue_idx on public.venue_claims (venue_id);

-- Keep updated_at current.
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger venues_touch before update on public.venues for each row execute function public.touch_updated_at();
create trigger players_touch before update on public.players for each row execute function public.touch_updated_at();
create trigger venue_stripe_accounts_touch before update on public.venue_stripe_accounts for each row execute function public.touch_updated_at();
create trigger bookings_touch before update on public.bookings for each row execute function public.touch_updated_at();
create trigger venue_claims_touch before update on public.venue_claims for each row execute function public.touch_updated_at();

-- Every new login gets a player row.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.players (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'))
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Row level security.
alter table public.venues enable row level security;
alter table public.venue_addons enable row level security;
alter table public.players enable row level security;
alter table public.venue_stripe_accounts enable row level security;
alter table public.bookings enable row level security;
alter table public.venue_claims enable row level security;

-- Anyone can browse live venues and what they sell.
create policy "Live venues are public" on public.venues for select to anon, authenticated using (active);
create policy "Live add-ons are public" on public.venue_addons for select to anon, authenticated using (active);

-- A player reads and edits only their own profile.
create policy "Players read own profile" on public.players for select to authenticated using ((select auth.uid()) = id);
create policy "Players update own profile" on public.players for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- A player reads only their own bookings. Bookings are written by the server after Stripe confirms.
create policy "Players read own bookings" on public.bookings for select to authenticated using ((select auth.uid()) = player_id);

-- A logged-in user can lodge a claim for a club and see their own claims. Approval happens on the server.
create policy "Users lodge own claims" on public.venue_claims for insert to authenticated with check ((select auth.uid()) = user_id and status = 'pending');
create policy "Users read own claims" on public.venue_claims for select to authenticated using ((select auth.uid()) = user_id);

-- venue_stripe_accounts has no policy: server only.
