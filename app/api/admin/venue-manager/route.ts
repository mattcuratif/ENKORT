import { db } from "@/lib/db";
import { isAdmin } from "@/lib/links";
import { fail } from "@/lib/stripe";
import { findVenue } from "@/lib/venue-accounts";

// ENKORT staff only. Links a venue to the ENKORT login that will manage it. The person must already have signed up on ENKORT with that email.
export async function POST(request: Request) {
  if (!isAdmin(request)) return fail("Not authorised", 401);
  const body = await request.json().catch(() => null);
  const venue = findVenue(body?.venueId);
  if (!venue) return fail("Unknown venue");
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Enter the manager's email address");
  try {
    let userId: string | null = null;
    for (let page = 1; page <= 20 && !userId; page++) {
      const { data, error } = await db().auth.admin.listUsers({ page, perPage: 200 });
      if (error) throw new Error(error.message);
      userId = data.users.find((u) => (u.email ?? "").toLowerCase() === email)?.id ?? null;
      if (data.users.length < 200) break;
    }
    if (!userId) return fail("No ENKORT login has that email yet. Ask them to create an account on ENKORT first.");
    const { data, error } = await db().from("venues").update({ claimed_by: userId, claimed_at: new Date().toISOString() }).eq("id", venue.id).select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) return fail("This venue is not in the database yet");
    return Response.json({ venue: venue.name, email });
  } catch (e) {
    console.error("venue-manager", e);
    return fail(e instanceof Error ? e.message : "Database error", 502);
  }
}
