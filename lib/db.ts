import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { connectionFor, placeBooking } from "./connectors";
import { accessFor } from "./managed";
import { sendBookingPaid, sendVenueBooking } from "./mail";

// Server-only Supabase client. It uses the secret key, which bypasses row level security, so it must never reach the browser.
let admin: SupabaseClient | null = null;

export function db(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Supabase is not configured");
  admin ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

// The signed-in player behind a request. The browser sends its Supabase access token; Supabase checks it, nothing here trusts it unchecked.
export async function playerFrom(request: Request): Promise<{ id: string; email: string | null } | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;
  const { data, error } = await db().auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? null };
}

export type BookingStatus = "pending" | "paid" | "cancelled" | "refunded" | "failed";

// Mirrors a Stripe payment onto its booking. Safe to run more than once.
// A paid or refunded booking is never moved back to pending or failed by a late or repeated event.
export async function markBooking(paymentIntentId: string, status: BookingStatus): Promise<void> {
  const allowedFrom: Record<BookingStatus, BookingStatus[]> = {
    pending: [],
    paid: ["pending", "failed"],
    failed: ["pending"],
    refunded: ["paid"],
    cancelled: ["pending", "failed"],
  };
  const { data, error } = await db()
    .from("bookings")
    .update({ status })
    .eq("stripe_payment_intent_id", paymentIntentId)
    .in("status", allowedFrom[status])
    .select("id, player_id, venue_id, starts_at, amount_cents, fee_cents, court_id, venues(name, managed, claimed_by), venue_courts(name)");
  if (error) throw new Error(error.message);
  // The update only returns a row the first time a booking becomes paid, so the player is emailed once
  // however many times Stripe or the browser reports the same payment.
  const row = data?.[0];
  // A venue on another booking system: the booking is placed there now, and the player hears once that has worked (or is refunded if it has not).
  if (status === "paid" && row?.player_id && (await connectionFor(row.venue_id))) {
    await placeBooking(row.id);
    return;
  }
  if (status === "paid" && row?.player_id) {
    try {
      const { data: found } = await db().auth.admin.getUserById(row.player_id);
      const venue = row.venues as unknown as { name: string; managed: boolean; claimed_by: string | null } | null;
      const court = (row.venue_courts as unknown as { name: string } | null)?.name ?? null;
      // A court held on ENKORT's own calendar is booked the moment it is paid: nothing is left to confirm with the venue.
      const held = Boolean(row.court_id);
      if (found.user?.email) await sendBookingPaid(found.user.email, { id: row.id, venue: venue?.name ?? "Court", startsAt: row.starts_at, amountCents: row.amount_cents + row.fee_cents, court, booked: held, access: held ? await accessFor(row.venue_id) : null });
      if (held && venue?.claimed_by) {
        const [manager, player] = await Promise.all([
          db().auth.admin.getUserById(venue.claimed_by),
          db().from("players").select("full_name, phone").eq("id", row.player_id).maybeSingle(),
        ]);
        if (manager.data.user?.email) await sendVenueBooking(manager.data.user.email, { id: row.id, venue: venue.name, court, startsAt: row.starts_at, amountCents: row.amount_cents, feeCents: row.fee_cents, player: player.data?.full_name ?? null, phone: player.data?.phone ?? null, email: found.user?.email ?? null });
      }
    } catch (e) {
      console.error("booking-email", e);
    }
  }
}
