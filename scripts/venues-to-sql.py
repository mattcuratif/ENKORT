"""Write a Supabase migration that makes public.venues match data/venues.json.

Usage: python3 scripts/venues-to-sql.py data/venues.json > supabase/migrations/<timestamp>_sync_venues.sql
Venues no longer in the file are switched off, not deleted, so past bookings keep their venue.
"""
import json
import sys

venues = json.load(open(sys.argv[1]))


def q(s):
    return "null" if s is None else "'" + str(s).replace("'", "''") + "'"


def cents(p):
    return "null" if p is None else str(round(p * 100))


def b(x):
    return "true" if x else "false"


cols = "id, name, suburb, area, address, price_cents, price_from, price_note, info, blurb, also, booking_url, lat, lng, exact, active"
out = [
    "-- Sync public.venues and public.venue_addons with data/venues.json (%d venues)." % len(venues),
    "",
    "alter table public.venues add column if not exists address text;",
    "alter table public.venues add column if not exists exact boolean not null default false;",
    "alter table public.venues add column if not exists price_from boolean not null default false;",
    "",
    "insert into public.venues (%s) values" % cols,
]
rows = []
for x in venues:
    also = "array[" + ", ".join(q(a) for a in x.get("also") or []) + "]::text[]"
    rows.append("  (" + ", ".join([
        q(x["id"]), q(x["name"]), q(x["suburb"]), q(x.get("area")), q(x.get("address")), cents(x.get("price")),
        b(x.get("from")), q(x.get("priceNote")), q(x.get("info")), q(x.get("blurb")), also, q(x.get("bookingUrl")),
        str(x["lat"]), str(x["lng"]), b(x.get("exact")), "true",
    ]) + ")")
out.append(",\n".join(rows))
updates = ", ".join("%s = excluded.%s" % (c, c) for c in cols.split(", ")[1:])
out.append("on conflict (id) do update set %s;" % updates)
out += ["", "update public.venues set active = false where id <> all (array[", ",\n".join("  " + q(x["id"]) for x in venues), "]);"]
out += ["", "delete from public.venue_addons;"]
addons = []
for x in venues:
    for i, e in enumerate(x.get("extras") or []):
        addons.append("  (" + ", ".join([q(x["id"]), q(e["name"]), cents(e["price"]), str(i)]) + ")")
if addons:
    out += ["insert into public.venue_addons (venue_id, name, price_cents, sort) values", ",\n".join(addons) + ";"]
print("\n".join(out))
