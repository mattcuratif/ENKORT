import { db, markBooking } from "@/lib/db";
import { fail, stripe } from "@/lib/stripe";
import { safeEqual } from "@/lib/links";
import { sayWhen } from "@/lib/when";

// Called by the page the player lands on after paying. It asks Stripe what happened to the payment and records that on the booking.
// The browser's word is never taken for it: the status comes from Stripe, and the caller must hold the payment's client secret.
// The Stripe webhook records the same result; whichever arrives first wins and the other is a no-op.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const id = typeof body?.paymentIntent === "string" && /^pi_[A-Za-z0-9]+$/.test(body.paymentIntent) ? body.paymentIntent : null;
  const secret = typeof body?.clientSecret === "string" ? body.clientSecret : "";
  if (!id || !secret) return fail("No payment to show");
  try {
    const intent = await stripe().paymentIntents.retrieve(id);
    if (!intent.client_secret || !safeEqual(intent.client_secret, secret)) return fail("No payment to show", 404);
    if (intent.status === "succeeded") await markBooking(id, "paid");
    else if (intent.status === "requires_payment_method" || intent.status === "canceled") await markBooking(id, "failed");
    const row = await db().from("bookings").select("status, starts_at, amount_cents, venues(name)").eq("stripe_payment_intent_id", id).maybeSingle();
    if (row.error) throw new Error(row.error.message);
    if (!row.data) return fail("No booking found for this payment", 404);
    const venue = row.data.venues as unknown as { name: string } | null;
    return Response.json({ status: row.data.status, payment: intent.status, venue: venue?.name ?? "Court", when: sayWhen(row.data.starts_at), amount: row.data.amount_cents });
  } catch (e) {
    console.error("booking-confirm", e);
    return fail("Could not check the payment. Your account page will show the booking once it is recorded.", 502);
  }
}
