import { markBooking } from "@/lib/db";
import { stripe } from "@/lib/stripe";

// Payment events from Stripe. Signature is checked first; with no secret configured, everything is refused.
// Each payment result is recorded on its booking. Handlers are safe to replay: a repeated event changes nothing.
// If recording fails, Stripe gets a 500 and sends the event again later.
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
  try {
    switch (event.type) {
      case "payment_intent.succeeded":
      case "payment_intent.payment_failed": {
        const pi = event.data.object;
        console.log(event.type, pi.id, pi.amount, pi.metadata.enkort_venue, pi.metadata.enkort_attempt);
        await markBooking(pi.id, event.type === "payment_intent.succeeded" ? "paid" : "failed");
        break;
      }
      case "charge.refunded": {
        const charge = event.data.object;
        console.log(event.type, charge.id);
        const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
        // Only a full refund ends the booking. A part refund (an add-on, say) leaves it paid.
        if (pi && charge.refunded) await markBooking(pi, "refunded");
        break;
      }
      case "charge.dispute.created":
      case "payout.failed":
        console.log(event.type, event.data.object.id);
        break;
    }
  } catch (e) {
    console.error("stripe-webhook", event.type, e);
    return new Response("Could not record the event", { status: 500 });
  }
  return new Response(null, { status: 200 });
}
