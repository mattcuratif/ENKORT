import { stripe } from "@/lib/stripe";

// Venue account events from Stripe (Accounts v2 sends these as thin events on their own destination).
export async function POST(request: Request) {
  const secret = process.env.STRIPE_THIN_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("Webhook not configured", { status: 400 });
  let note;
  try {
    note = await stripe().parseEventNotificationAsync(await request.text(), signature, secret);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }
  if (note.type.startsWith("v2.core.account")) {
    const related = "related_object" in note ? note.related_object : null;
    console.log(note.type, related && "id" in related ? related.id : "");
  }
  return new Response(null, { status: 200 });
}
