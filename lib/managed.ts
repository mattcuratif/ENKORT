import { db } from "./db";
import type { FreeHour } from "./ta";
import { melbourneInstant } from "./when";

// ENKORT's own venue system: venues that take their bookings on ENKORT.
// The venue's courts, hours, prices and block-outs live in the database; a free hour is one where at least one court is open, unblocked and unbooked.

export type Court = { id: string; name: string; surface: string | null; indoor: boolean; lights: boolean; active: boolean; sort: number };
export type Hours = { weekday: number; opens: number; closes: number; price_cents: number };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// Whether this venue takes its bookings on ENKORT. False if the database cannot be reached, so the page falls back to showing no booking.
// The gate code and access instructions for a venue, or null if it has given none. For paid bookings only.
export async function accessFor(venueId: string): Promise<{ code: string | null; notes: string | null } | null> {
  try {
    const { data } = await db().from("venue_access").select("code, notes").eq("venue_id", venueId).maybeSingle();
    return data && (data.code || data.notes) ? { code: data.code, notes: data.notes } : null;
  } catch {
    return null;
  }
}

export async function isManaged(venueId: string): Promise<boolean> {
  try {
    const { data } = await db().from("venues").select("managed").eq("id", venueId).maybeSingle();
    return data?.managed === true;
  } catch {
    return false;
  }
}

// The free hours at a managed venue on a Melbourne date, with the price of each. Null if the date is malformed.
export async function managedFreeHours(venueId: string, date: string): Promise<FreeHour[] | null> {
  if (!DATE.test(date)) return null;
  const dayStart = melbourneInstant(date, "00:00");
  if (!dayStart) return null;
  const dayEnd = new Date(dayStart.getTime() + 26 * 3600_000); // covers the 25-hour day when the clocks go back
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const fresh = new Date(Date.now() - 30 * 60_000).toISOString();
  const [courts, hours, bookings, blocks] = await Promise.all([
    db().from("venue_courts").select("id").eq("venue_id", venueId).eq("active", true),
    db().from("venue_hours").select("opens, closes, price_cents").eq("venue_id", venueId).eq("weekday", weekday),
    db().from("bookings").select("court_id, starts_at, ends_at, status, created_at").eq("venue_id", venueId).in("status", ["paid", "pending"]).lt("starts_at", dayEnd.toISOString()).gt("ends_at", dayStart.toISOString()),
    db().from("venue_blocks").select("court_id, starts_at, ends_at").eq("venue_id", venueId).lt("starts_at", dayEnd.toISOString()).gt("ends_at", dayStart.toISOString()),
  ]);
  for (const r of [courts, hours, bookings, blocks]) if (r.error) throw new Error(r.error.message);
  const bands = hours.data ?? [];
  const held = (bookings.data ?? []).filter((b) => b.court_id && (b.status === "paid" || b.created_at > fresh));
  // The price of the half hour starting at this minute, or null if the venue is closed then.
  const half = (m: number) => {
    const band = bands.find((b) => b.opens <= m && m + 30 <= b.closes);
    return band ? band.price_cents / 2 : null;
  };
  const out: FreeHour[] = [];
  for (let m = 0; m <= 1380; m += 30) {
    const a = half(m), b = half(m + 30);
    if (a === null || b === null) continue;
    const start = melbourneInstant(date, hhmm(m));
    if (!start) continue;
    const s = start.getTime(), e = s + 3600_000;
    const overlaps = (x: { starts_at: string; ends_at: string }) => new Date(x.starts_at).getTime() < e && new Date(x.ends_at).getTime() > s;
    const free = (courts.data ?? []).filter((c) =>
      !held.some((x) => x.court_id === c.id && overlaps(x)) &&
      !(blocks.data ?? []).some((k) => (k.court_id === null || k.court_id === c.id) && overlaps(k)),
    ).length;
    if (free > 0) out.push({ time: hhmm(m), cents: Math.round(a + b), courts: free });
  }
  return out;
}
