-- Newsletter sign-ups from the site. Server only: the site writes with the secret key, nobody reads it from a browser.
create table if not exists public.newsletter_signups (
  email text primary key check (char_length(email) <= 254),
  source text,
  created_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);
alter table public.newsletter_signups enable row level security;
