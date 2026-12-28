import venues from "@/data/venues.json";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/links";
import { fail } from "@/lib/stripe";

// ENKORT staff only. Adds to the database every venue on the site's list that the database does not have yet.
// A booking needs its venue in the database, so this runs whenever venues are added to the list.
// It only adds: a venue already in the database is left exactly as it is, and nothing is switched off or deleted.
type V = { id: string; name: string; suburb: string; area?: string | null; address?: string | null; price?: number | null; from?: boolean; priceNote?: string | null; info?: string | null; blurb?: string | null; also?: string[]; bookingUrl?: string | null; lat: number; lng: number; exact?: boolean };

async function have(): Promise<Set<string>> {
  const ids = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from("venues").select("id").order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) ids.add(r.id);
    if (!data || data.length < 1000) return ids;
  }
}

export async function POST(request: Request) {
  if (!isAdmin(request)) return fail("Not authorised", 401);
  const body = await request.json().catch(() => null);
  try {
    const before = await have();
    const missing = (venues as V[]).filter((v) => !before.has(v.id));
    // With check set, nothing is written: the reply only says how many would be added.
    if (body?.check === true) return Response.json({ onSite: venues.length, inDatabase: before.size, missing: missing.length });
    const rows = missing.map((v) => ({
      id: v.id, name: v.name, suburb: v.suburb, area: v.area ?? null, address: v.address ?? null,
      price_cents: v.price == null ? null : Math.round(v.price * 100), price_from: v.from === true, price_note: v.priceNote ?? null,
      info: v.info ?? null, blurb: v.blurb ?? null, also: v.also ?? [], booking_url: v.bookingUrl ?? null, lat: v.lat, lng: v.lng, exact: v.exact === true, active: true,
    }));
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await db().from("venues").upsert(rows.slice(i, i + 200), { onConflict: "id", ignoreDuplicates: true });
      if (error) throw new Error(error.message);
    }
    const after = await have();
    return Response.json({ onSite: venues.length, inDatabase: after.size, added: after.size - before.size, missing: (venues as V[]).filter((v) => !after.has(v.id)).length });
  } catch (e) {
    console.error("sync-venues", e);
    return fail(e instanceof Error ? e.message : "Database error", 502);
  }
}
