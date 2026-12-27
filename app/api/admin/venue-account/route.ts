import { isAdmin, sign } from "@/lib/links";
import { fail } from "@/lib/stripe";
import { accountIdFor, createAccountFor, findVenue, transfersStatus } from "@/lib/venue-accounts";

// ENKORT staff only. Creates the venue's Stripe account (once) and returns the onboarding link to send to the venue.
export async function POST(request: Request) {
  if (!isAdmin(request)) return fail("Not authorised", 401);
  const body = await request.json().catch(() => null);
  const venue = findVenue(body?.venueId);
  if (!venue) return fail("Unknown venue");
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  try {
    let accountId = await accountIdFor(venue.id);
    const created = !accountId;
    if (!accountId) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Enter the venue's email address");
      accountId = await createAccountFor(venue, email);
    }
    const link = `${new URL(request.url).origin}/onboard?v=${encodeURIComponent(venue.id)}&k=${sign(venue.id)}`;
    return Response.json({ venue: venue.name, accountId, created, status: await transfersStatus(accountId), link });
  } catch (e) {
    console.error("venue-account", e);
    return fail(e instanceof Error ? e.message : "Stripe error", 502);
  }
}
