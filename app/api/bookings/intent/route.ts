import { fail, feeBps, stripe } from "@/lib/stripe";
import { accountIdFor, findVenue, transfersStatus } from "@/lib/venue-accounts";

// Starts payment for one hour of court at a venue. Every amount is worked out here from ENKORT's own venue data, in cents.
// Destination charge: the player pays ENKORT, ENKORT keeps its fee, Stripe forwards the rest to the venue.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const venue = findVenue(body?.venueId);
  if (!venue) return fail("Unknown venue");
  if (!venue.price) return fail("This venue has no published price");
  const attempt = typeof body?.attempt === "string" && /^[0-9a-f-]{36}$/.test(body.attempt) ? body.attempt : null;
  if (!attempt) return fail("Missing booking attempt id");
  try {
    const accountId = await accountIdFor(venue.id);
    if (!accountId) return fail("This venue is not taking bookings on Enkort yet", 409);
    if ((await transfersStatus(accountId)) !== "active") return fail("This venue has not finished its payment setup", 409);
    const amount = Math.round(venue.price * 100);
    const fee = Math.round((amount * feeBps()) / 10000);
    const intent = await stripe().paymentIntents.create(
      {
        amount,
        currency: "aud",
        automatic_payment_methods: { enabled: true },
        application_fee_amount: fee,
        transfer_data: { destination: accountId },
        description: `Court, one hour: ${venue.name}`,
        metadata: { enkort_venue: venue.id, enkort_attempt: attempt },
      },
      { idempotencyKey: `enkort-booking-${venue.id}-${attempt}` },
    );
    return Response.json({ clientSecret: intent.client_secret, venue: venue.name, amount, fee, toVenue: amount - fee });
  } catch (e) {
    console.error("booking-intent", e);
    return fail("Could not start the payment. Try again shortly.", 502);
  }
}
