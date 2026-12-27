import { stripe } from "@/lib/stripe";

// Payment events from Stripe. Signature is checked first; with no secret configured, everything is refused.
// There is no bookings store yet, so each event is logged with the ids needed to act on it. Handlers are safe to replay.
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("Webhook not configured", { status: 400 });
  let event;
  try {
    event = await stripe().webhooks.constructEventAsync(await request.text(), signature, secret);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }
  switch (event.type) {
    case "payment_intent.succeeded":
    case "payment_intent.payment_failed": {
      const pi = event.data.object;
      console.log(event.type, pi.id, pi.amount, pi.metadata.enkort_venue, pi.metadata.enkort_attempt);
      break;
    }
    case "charge.refunded":
    case "charge.dispute.created":
    case "payout.failed":
      console.log(event.type, event.data.object.id);
      break;
  }
  return new Response(null, { status: 200 });
}
