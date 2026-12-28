import { type NextRequest } from "next/server";
import { db, playerFrom } from "@/lib/db";
import { isAdmin } from "@/lib/links";
import { fail } from "@/lib/stripe";
import { findVenue } from "@/lib/venue-accounts";
import { melbourneInstant } from "@/lib/when";

// The venue dashboard's data. Only the person ENKORT has linked to a venue (venues.claimed_by) can read or change it, or ENKORT staff with the admin token.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Who is asking, and whether they may manage this venue.
async function allowed(request: Request, venueId: string): Promise<boolean> {
  if (isAdmin(request)) return true;
  const player = await playerFrom(request);
  if (!player) return false;
  const { data } = await db().from("venues").select("claimed_by").eq("id", venueId).maybeSingle();
  return data?.claimed_by === player.id;
}

async function state(venueId: string) {
  const now = new Date().toISOString();
  const fresh = new Date(Date.now() - 30 * 60_000).toISOString();
  const access = await db().from("venue_access").select("code, notes").eq("venue_id", venueId).maybeSingle();
  const [venue, courts, hours, blocks, bookings] = await Promise.all([
    db().from("venues").select("id, name, managed").eq("id", venueId).single(),
    db().from("venue_courts").select("id, name, surface, indoor, lights, active, sort").eq("venue_id", venueId).order("sort").order("name"),
    db().from("venue_hours").select("weekday, opens, closes, price_cents").eq("venue_id", venueId).order("weekday").order("opens"),
    db().from("venue_blocks").select("id, court_id, starts_at, ends_at, reason").eq("venue_id", venueId).gt("ends_at", now).order("starts_at").limit(200),
    db().from("bookings").select("id, court_id, starts_at, ends_at, status, amount_cents, fee_cents, created_at, player_id, players(full_name, phone)").eq("venue_id", venueId).in("status", ["paid", "pending"]).gt("ends_at", now).order("starts_at").limit(200),
  ]);
  for (const r of [venue, courts, hours, blocks, bookings]) if (r.error) throw new Error(r.error.message);
  // A booking that was started and never paid is not shown once it has stopped holding its court.
  const live = (bookings.data ?? []).filter((b) => b.status === "paid" || b.created_at > fresh);
  const emails = new Map<string, string>();
  for (const id of new Set(live.map((b) => b.player_id).filter((x): x is string => Boolean(x)))) {
    const { data } = await db().auth.admin.getUserById(id);
    if (data.user?.email) emails.set(id, data.user.email);
  }
  return {
    venue: venue.data,
    access: { code: access.data?.code ?? "", notes: access.data?.notes ?? "" },
    courts: courts.data ?? [],
    hours: hours.data ?? [],
    blocks: blocks.data ?? [],
    bookings: live.map((b) => {
      const p = b.players as unknown as { full_name: string | null; phone: string | null } | null;
      return { id: b.id, court_id: b.court_id, starts_at: b.starts_at, ends_at: b.ends_at, status: b.status, amount_cents: b.amount_cents, fee_cents: b.fee_cents, player: p?.full_name ?? null, phone: p?.phone ?? null, email: b.player_id ? emails.get(b.player_id) ?? null : null };
    }),
  };
}

// With no venue: the venues this login manages. With one: that venue's courts, hours, block-outs and coming bookings.
export async function GET(request: NextRequest) {
  try {
    const venueId = request.nextUrl.searchParams.get("venueId");
    if (!venueId) {
      const player = await playerFrom(request);
      if (!player) return fail("Sign in", 401);
      const { data, error } = await db().from("venues").select("id, name, suburb, managed").eq("claimed_by", player.id).order("name");
      if (error) throw new Error(error.message);
      return Response.json({ venues: data ?? [] });
    }
    if (!findVenue(venueId)) return fail("Unknown venue", 404);
    if (!(await allowed(request, venueId))) return fail("Not authorised", 401);
    return Response.json(await state(venueId));
  } catch (e) {
    console.error("manage", e);
    return fail("Could not load the venue. Try again shortly.", 502);
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const venue = findVenue(body?.venueId);
  if (!venue) return fail("Unknown venue", 404);
  try {
    if (!(await allowed(request, venue.id))) return fail("Not authorised", 401);
    const action = body?.action;

    if (action === "courts") {
      // The full list of courts as the venue wants it. A court left off the list is switched off, not deleted, so past bookings keep their court.
      const list = Array.isArray(body.courts) ? body.courts.slice(0, 60) : null;
      if (!list) return fail("Send the list of courts");
      const keep: string[] = [];
      for (const [i, c] of list.entries()) {
        const name = text(c?.name, 60);
        if (!name) return fail("Every court needs a name");
        const row = { venue_id: venue.id, name, surface: text(c?.surface, 60) || null, indoor: c?.indoor === true, lights: c?.lights === true, active: true, sort: i };
        if (typeof c?.id === "string" && UUID.test(c.id)) {
          const { error } = await db().from("venue_courts").update(row).eq("id", c.id).eq("venue_id", venue.id);
          if (error) throw new Error(error.message);
          keep.push(c.id);
        } else {
          const { data, error } = await db().from("venue_courts").insert(row).select("id").single();
          if (error) throw new Error(error.message);
          keep.push(data.id);
        }
      }
      const { data: all } = await db().from("venue_courts").select("id").eq("venue_id", venue.id);
      const gone = (all ?? []).map((c) => c.id).filter((id) => !keep.includes(id));
      if (gone.length) {
        const { error } = await db().from("venue_courts").update({ active: false }).in("id", gone);
        if (error) throw new Error(error.message);
      }
    } else if (action === "hours") {
      // The full set of opening hours and prices. Replaces what was there.
      const list = Array.isArray(body.hours) ? body.hours.slice(0, 70) : null;
      if (!list) return fail("Send the opening hours");
      const rows: { venue_id: string; weekday: number; opens: number; closes: number; price_cents: number }[] = [];
      for (const h of list) {
        const weekday = Number(h?.weekday), opens = Number(h?.opens), closes = Number(h?.closes), price = Number(h?.price_cents);
        if (![weekday, opens, closes, price].every(Number.isInteger)) return fail("Hours and prices must be whole numbers");
        if (weekday < 0 || weekday > 6 || opens < 0 || closes > 1440 || opens % 30 || closes % 30 || closes - opens < 60) return fail("Each row needs a day, and an opening and closing time on the half hour at least an hour apart");
        if (price < 100 || price > 100000) return fail("A price for an hour must be between A$1 and A$1,000");
        if (rows.some((r) => r.weekday === weekday && r.opens < closes && opens < r.closes)) return fail("Two rows for the same day overlap");
        rows.push({ venue_id: venue.id, weekday, opens, closes, price_cents: price });
      }
      const cleared = await db().from("venue_hours").delete().eq("venue_id", venue.id);
      if (cleared.error) throw new Error(cleared.error.message);
      if (rows.length) {
        const { error } = await db().from("venue_hours").insert(rows);
        if (error) throw new Error(error.message);
      }
    } else if (action === "block") {
      const start = melbourneInstant(body.date, body.from);
      const end = melbourneInstant(body.date, body.to);
      if (!start || !end || end.getTime() <= start.getTime()) return fail("Pick a date, a start time and a later end time");
      const courtId = typeof body.courtId === "string" && UUID.test(body.courtId) ? body.courtId : null;
      if (courtId) {
        const { data } = await db().from("venue_courts").select("id").eq("id", courtId).eq("venue_id", venue.id).maybeSingle();
        if (!data) return fail("Unknown court");
      }
      const { error } = await db().from("venue_blocks").insert({ venue_id: venue.id, court_id: courtId, starts_at: start.toISOString(), ends_at: end.toISOString(), reason: text(body.reason, 120) || null });
      if (error) throw new Error(error.message);
    } else if (action === "unblock") {
      if (typeof body.id !== "string" || !UUID.test(body.id)) return fail("Unknown block-out");
      const { error } = await db().from("venue_blocks").delete().eq("id", body.id).eq("venue_id", venue.id);
      if (error) throw new Error(error.message);
    } else if (action === "access") {
      // The gate code and how to get in. Shown only to players with a paid booking.
      const { error } = await db().from("venue_access").upsert({ venue_id: venue.id, code: text(body.code, 40) || null, notes: text(body.notes, 1200) || null, updated_at: new Date().toISOString() }, { onConflict: "venue_id" });
      if (error) throw new Error(error.message);
    } else if (action === "managed") {
      const on = body.on === true;
      if (on) {
        // Nothing can be sold until there is a court and a time to sell.
        const [courts, hours] = await Promise.all([
          db().from("venue_courts").select("id", { count: "exact", head: true }).eq("venue_id", venue.id).eq("active", true),
          db().from("venue_hours").select("id", { count: "exact", head: true }).eq("venue_id", venue.id),
        ]);
        if (!courts.count || !hours.count) return fail("Add at least one court and one day of opening hours first");
      }
      const { error } = await db().from("venues").update({ managed: on }).eq("id", venue.id);
      if (error) throw new Error(error.message);
    } else {
      return fail("Unknown action");
    }
    return Response.json(await state(venue.id));
  } catch (e) {
    console.error("manage", e);
    return fail("Could not save. Try again shortly.", 502);
  }
}
