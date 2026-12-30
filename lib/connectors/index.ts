import { db } from "../db";
import { sendBookingNotPlaced, sendBookingPaid } from "../mail";
import { stripe } from "../stripe";
import { melbourneDate, melbourneMinutes } from "../when";
import { mindbody } from "./mindbody";
import type { Connection, Connector, Person, Platform } from "./types";

// The layer over other booking systems. A venue with a row in venue_connections has its courts read from, and its bookings placed in, that system.

const CONNECTORS: Partial<Record<Platform, Connector>> = { mindbody };

// The venue's connection and its connector, or null if the venue is not on an outside system ENKORT can use yet.
export async function connectionFor(venueId: string): Promise<{ connection: Connection; connector: Connector } | null> {
  try {
    const { data } = await db().from("venue_connections").select("platform, config, active").eq("venue_id", venueId).maybeSingle();
    if (!data?.active) return null;
    const connector = CONNECTORS[data.platform as Platform];
    if (!connector?.ready()) return null;
    return { connection: { venueId, platform: data.platform as Platform, config: data.config ?? {} }, connector };
  } catch {
    return null;
  }
}

// The player's account in the venue's system: the one ENKORT already knows, or found or made now and remembered.
export async function accountFor(connection: Connection, connector: Connector, who: Person): Promise<string> {
  const scope = String(connection.config.siteId ?? connection.venueId);
  const known = await db().from("player_connections").select("external_id").eq("player_id", who.id).eq("platform", connection.platform).eq("scope", scope).maybeSingle();
  if (known.data?.external_id) return known.data.external_id;
  const id = await connector.account(connection, who);
  const saved = await db().from("player_connections").upsert({ player_id: who.id, platform: connection.platform, scope, external_id: id }, { onConflict: "player_id,platform,scope" });
  if (saved.error) throw new Error(saved.error.message);
  return id;
}

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// Runs once, when a booking at a connected venue is first paid: places it in the venue's system and tells the player.
// If the venue's system refuses it, the player is refunded in full straight away and told. Nobody at the venue or at ENKORT has to do anything.
export async function placeBooking(bookingId: string): Promise<void> {
  const { data: b, error } = await db().from("bookings").select("id, player_id, venue_id, starts_at, amount_cents, fee_cents, stripe_payment_intent_id, external_ref, venues(name)").eq("id", bookingId).single();
  if (error || !b || b.external_ref || !b.player_id) return;
  const link = await connectionFor(b.venue_id);
  if (!link) return;
  const venue = (b.venues as unknown as { name: string } | null)?.name ?? "Court";
  const [user, profile] = await Promise.all([db().auth.admin.getUserById(b.player_id), db().from("players").select("full_name, phone").eq("id", b.player_id).maybeSingle()]);
  const email = user.data.user?.email ?? null;
  try {
    if (!email) throw new Error("The player has no email address");
    const start = new Date(b.starts_at);
    const account = await accountFor(link.connection, link.connector, { id: b.player_id, email, name: profile.data?.full_name ?? null, phone: profile.data?.phone ?? null });
    const placed = await link.connector.book(link.connection, account, melbourneDate(start), hhmm(melbourneMinutes(start)), `ENKORT booking ${b.id.slice(0, 8).toUpperCase()}`, false);
    const saved = await db().from("bookings").update({ external_platform: link.connection.platform, external_ref: placed.ref, placed_at: new Date().toISOString(), place_error: null }).eq("id", b.id);
    if (saved.error) console.error("place-booking", "placed but not recorded", b.id, placed.ref, saved.error.message);
    await sendBookingPaid(email, { id: b.id, venue, startsAt: b.starts_at, amountCents: b.amount_cents + b.fee_cents, court: placed.court, booked: true });
  } catch (e) {
    const why = e instanceof Error ? e.message : "Unknown error";
    console.error("place-booking", b.id, why);
    await db().from("bookings").update({ external_platform: link.connection.platform, place_error: why.slice(0, 500) }).eq("id", b.id);
    try {
      if (b.stripe_payment_intent_id) {
        const intent = await stripe().paymentIntents.retrieve(b.stripe_payment_intent_id);
        const direct = Boolean(intent.transfer_data?.destination);
        // The Stripe refund event then marks the booking refunded.
        await stripe().refunds.create({ payment_intent: intent.id, ...(direct ? { reverse_transfer: true, refund_application_fee: true } : {}) }, { idempotencyKey: `enkort-unplaced-${b.id}` });
      }
      if (email) await sendBookingNotPlaced(email, { id: b.id, venue, startsAt: b.starts_at, amountCents: b.amount_cents + b.fee_cents });
    } catch (again) {
      console.error("place-booking", "REFUND FAILED, needs attention", b.id, again);
    }
  }
}
