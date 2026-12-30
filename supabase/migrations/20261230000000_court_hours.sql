-- The court watch: a running record of every free court hour ENKORT can see at venues with live court times.
-- One row per venue per start time. Each reading updates the row, so the table shows what was offered, what was taken,
-- what went unsold, and what came back after a cancellation. Server only: nobody reads it from a browser.
create table if not exists public.court_hours (
  venue_id text not null references public.venues(id) on delete cascade,
  starts_at timestamptz not null,
  cents integer not null check (cents >= 0),
  courts integer not null check (courts >= 0),        -- courts free at the latest reading
  most_courts integer not null check (most_courts >= 0), -- the most courts ever seen free for this hour
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  gone_at timestamptz,                                -- when the hour stopped being offered before it started: taken
  reopened integer not null default 0,                -- times it came back after being taken: a cancellation
  reopened_at timestamptz,
  primary key (venue_id, starts_at)
);
create index if not exists court_hours_starts on public.court_hours (starts_at);
create index if not exists court_hours_reopened on public.court_hours (reopened_at) where reopened_at is not null;
alter table public.court_hours enable row level security;

-- Where the watch has got to: which venue comes next, and when it last ran.
create table if not exists public.watch_state (
  id text primary key,
  cursor integer not null default 0,
  ran_at timestamptz
);
alter table public.watch_state enable row level security;
insert into public.watch_state (id) values ('hours') on conflict do nothing;

-- Claims the next run. Returns the venue to start from, or null when a run started less than four minutes ago,
-- so the public trigger cannot be used to make ENKORT read the venues' feed more often than intended.
create or replace function public.claim_watch(p_step integer, p_total integer) returns integer
language plpgsql security definer set search_path = public as $$
declare v_cursor integer;
begin
  update watch_state set ran_at = now(), cursor = (cursor + p_step) % greatest(p_total, 1)
  where id = 'hours' and (ran_at is null or ran_at < now() - interval '4 minutes')
  returning (cursor - p_step + greatest(p_total, 1)) % greatest(p_total, 1) into v_cursor;
  return v_cursor;
end $$;

-- Records one reading of one venue's free hours between two moments (one Melbourne day).
-- p_hours: [{"starts_at": "...", "cents": 2000, "courts": 2}, ...]. An hour in the list is free now. An hour ENKORT had seen
-- free that is no longer in the list, and is still more than 30 minutes away, has been taken.
create or replace function public.record_hours(p_venue text, p_from timestamptz, p_to timestamptz, p_hours jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_seen integer; v_taken integer; v_reopened integer;
begin
  select count(*) into v_reopened from court_hours c
  join jsonb_to_recordset(p_hours) as h(starts_at timestamptz, cents integer, courts integer) on h.starts_at = c.starts_at
  where c.venue_id = p_venue and c.gone_at is not null;

  insert into court_hours as c (venue_id, starts_at, cents, courts, most_courts)
  select p_venue, h.starts_at, h.cents, h.courts, h.courts
  from jsonb_to_recordset(p_hours) as h(starts_at timestamptz, cents integer, courts integer)
  where h.starts_at >= p_from and h.starts_at < p_to
  on conflict (venue_id, starts_at) do update set
    cents = excluded.cents, courts = excluded.courts, most_courts = greatest(c.most_courts, excluded.courts), last_seen = now(),
    reopened = c.reopened + case when c.gone_at is not null then 1 else 0 end,
    reopened_at = case when c.gone_at is not null then now() else c.reopened_at end,
    gone_at = null;
  get diagnostics v_seen = row_count;

  update court_hours c set gone_at = now(), courts = 0
  where c.venue_id = p_venue and c.gone_at is null
    and c.starts_at >= greatest(p_from, now() + interval '30 minutes') and c.starts_at < p_to
    and not exists (select 1 from jsonb_to_recordset(p_hours) as h(starts_at timestamptz) where h.starts_at = c.starts_at);
  get diagnostics v_taken = row_count;

  return jsonb_build_object('seen', v_seen, 'taken', v_taken, 'reopened', v_reopened);
end $$;

-- What the watch has seen at each venue over the last p_days days, for hours that have already started.
-- offered: court hours seen free. unsold: court hours still free at the last reading before they started, and their value.
create or replace function public.hours_report(p_days integer) returns table (
  venue_id text, name text, suburb text, offered bigint, unsold bigint, unsold_cents bigint, reopened bigint, since timestamptz
) language sql security definer set search_path = public as $$
  select c.venue_id, v.name, v.suburb,
    sum(c.most_courts)::bigint,
    -- Only an hour read within two hours of its start counts as unsold; an older reading says nothing about how it ended.
    sum(case when c.gone_at is null and c.last_seen >= c.starts_at - interval '2 hours' then c.courts else 0 end)::bigint,
    sum(case when c.gone_at is null and c.last_seen >= c.starts_at - interval '2 hours' then c.courts * c.cents else 0 end)::bigint,
    sum(c.reopened)::bigint, min(c.first_seen)
  from court_hours c join venues v on v.id = c.venue_id
  where c.starts_at < now() and c.starts_at >= now() - make_interval(days => p_days)
  group by c.venue_id, v.name, v.suburb
  order by 6 desc
$$;

revoke all on function public.claim_watch(integer, integer) from public, anon, authenticated;
revoke all on function public.record_hours(text, timestamptz, timestamptz, jsonb) from public, anon, authenticated;
revoke all on function public.hours_report(integer) from public, anon, authenticated;
grant execute on function public.claim_watch(integer, integer) to service_role;
grant execute on function public.record_hours(text, timestamptz, timestamptz, jsonb) to service_role;
grant execute on function public.hours_report(integer) to service_role;

-- Runs the watch every five minutes by calling the site. Each run reads the next 60 venues, so every venue is read about every half hour.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('enkort-court-watch') where exists (select 1 from cron.job where jobname = 'enkort-court-watch');
select cron.schedule('enkort-court-watch', '*/5 * * * *', $$select net.http_post(url := 'https://www.enkort.com/api/watch', body := '{}'::jsonb)$$);
