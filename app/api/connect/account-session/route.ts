import { verify } from "@/lib/links";
import { fail, stripe } from "@/lib/stripe";
import { accountIdFor, findVenue, transfersStatus } from "@/lib/venue-accounts";

// Called by the venue's onboarding page. The signed link proves which venue this is; the account is looked up on the server.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const venue = findVenue(body?.venueId);
  if (!venue || typeof body?.k !== "string") return fail("This link is not valid", 403);
  try {
    if (!verify(venue.id, body.k)) return fail("This link is not valid", 403);
    const accountId = await accountIdFor(venue.id);
    if (!accountId) return fail("This venue has not been set up for payments yet", 404);
    const status = await transfersStatus(accountId);
    if (body.statusOnly) return Response.json({ venue: venue.name, status });
    const session = await stripe().accountSessions.create({
      account: accountId,
      components: { account_onboarding: { enabled: true }, notification_banner: { enabled: true } },
    });
    return Response.json({ venue: venue.name, status, clientSecret: session.client_secret });
  } catch (e) {
    console.error("account-session", e);
    return fail("Could not reach Stripe. Try again shortly.", 502);
  }
}
