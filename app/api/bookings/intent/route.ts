import { db, playerFrom } from "@/lib/db";
import { bookingFee } from "@/lib/fee";
import { fail, liveMode, stripe } from "@/lib/stripe";
import { accountFor, connectionFor } from "@/lib/connectors";
import { isManaged, managedFreeHours } from "@/lib/managed";
import { freeHours } from "@/lib/ta";
import { accountIdFor, findVenue, transfersStatus } from "@/lib/venue-accounts";
import { melbourneInstant, sayWhen, startProblem } from "@/lib/when";

// Starts a booking: one hour of court at a venue, at the time the player asked for.
// Every amount is worked out here from ENKORT's own venue data, in cents. Nothing about price comes from the browser.
// The player pays the venue's price plus ENKORT's booking fee. The venue receives its price in full.
// The booking is saved as pending first, then the payment is created against it, so a payment can never exist without its booking.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const venue = findVenue(body?.venueId);
  if (!venue) return fail("Unknown venue");
  // A venue with live availability is charged the price of the hour chosen, read from the feed. Any other venue needs a published price.
  // A venue that takes its bookings on ENKORT is charged its own price for the hour, and a court is held for the player.
  // A venue on another booking system (Mindbody and the like) is read from, and booked in, that system.
  // A venue that has switched on bookings on ENKORT is booked on ENKORT's own calendar, whatever other system it also uses.
  const managed = await isManaged(venue.id);
  const ta = managed ? null : venue.ta;
  const link = managed || ta ? null : await connectionFor(venue.id);
  if (!ta && !managed && !link) {
    if (!venue.price) return fail("This venue has no published price");
    // A "from" price is the cheapest published rate, not the rate for the hour chosen, so it can't be charged.
    if (venue.from) return fail("Booking for this venue is not open yet");
  }
  const attempt = typeof body?.attempt === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(body.attempt) ? body.attempt : null;
  if (!attempt) return fail("Missing booking attempt id");
  const start = melbourneInstant(body?.date, body?.time);
  if (!start) return fail("Pick a date and a start time");
  const problem = startProblem(start, new Date());
  if (problem) return fail(problem);
  const end = new Date(start.getTime() + 60 * 60_000);

  // Where ENKORT can see the venue's courts, the hour must still be free now, whatever the page showed a minute ago.
  let live: number | null = null;
  if (ta || managed || link) {
    const hours = ta ? await freeHours(ta, String(body?.date)) : link ? await link.connector.freeHours(link.connection, String(body?.date)).catch(() => null) : await managedFreeHours(venue.id, String(body?.date)).catch(() => null);
    if (!hours) return fail("Court times cannot be checked right now. Try again shortly.", 502);
    const hour = hours.find((h) => h.time === body?.time);
    if (!hour) return fail("That time has just gone. Pick another.", 409);
    live = hour.cents;
  }

  try {
    const player = await playerFrom(request);
    if (!player) return fail("Sign in to book", 401);

    const amount = live ?? Math.round((venue.price ?? 0) * 100);
    if (amount < 100) return fail("This venue has no published price");
    // amount is the venue's price for the hour. fee is ENKORT's booking fee on top. total is what the player's card is charged.
    const fee = bookingFee(amount);
    const total = amount + fee;

    // A venue that has finished Stripe onboarding is paid its price straight away (destination charge); ENKORT keeps the booking fee.
    // Any other venue: ENKORT takes the payment, places the booking with the venue, and pays the venue itself.
    const accountId = await accountIdFor(venue.id);
    const direct = accountId !== null && (await transfersStatus(accountId)) === "active";

    // With real money, a booking is only taken where ENKORT holds the venue's calendar and the venue is paid its share directly.
    // Anywhere else ENKORT would be holding a player's money for a court nobody has reserved.
    if (liveMode() && !(managed && direct)) return fail("Booking for this venue is not open yet");

    // Players made before the trigger existed have no profile row; a booking needs one.
    const profile = await db().from("players").upsert({ id: player.id }, { onConflict: "id", ignoreDuplicates: true });
    if (profile.error) throw new Error(profile.error.message);

    if (link) {
      // Before any money moves, the venue's system is asked whether it would take this booking for this player. Nothing is saved there yet.
      if (!player.email) return fail("Add an email address to your account to book this venue");
      try {
        const who = await db().from("players").select("full_name, phone").eq("id", player.id).maybeSingle();
        const account = await accountFor(link.connection, link.connector, { id: player.id, email: player.email, name: who.data?.full_name ?? null, phone: who.data?.phone ?? null });
        await link.connector.book(link.connection, account, String(body?.date), String(body?.time), "ENKORT check", true);
      } catch (e) {
        console.error("booking-intent", "venue system refused", venue.id, e);
        return fail("The venue's system would not take that booking. Pick another time.", 409);
      }
    }
    if (managed) {
      // Picks a free court and saves the booking against it in one step, so two players can never be given the same court.
      const held = await db().rpc("hold_court", { p_venue: venue.id, p_player: player.id, p_starts: start.toISOString(), p_ends: end.toISOString(), p_attempt: attempt, p_court_cents: amount, p_fee_cents: fee });
      if (held.error) throw new Error(held.error.message);
      if (!held.data) return fail("That time has just gone. Pick another.", 409);
    } else {
      const saved = await db()
        .from("bookings")
        .upsert(
          { player_id: player.id, venue_id: venue.id, starts_at: start.toISOString(), ends_at: end.toISOString(), court_cents: amount, addons_cents: 0, amount_cents: amount, fee_cents: fee, attempt_id: attempt },
          { onConflict: "attempt_id", ignoreDuplicates: true },
        );
      if (saved.error) throw new Error(saved.error.message);
    }
    const row = await db().from("bookings").select("id, player_id, venue_id, starts_at, status").eq("attempt_id", attempt).single();
    if (row.error) throw new Error(row.error.message);
    // The attempt id is made in the browser. If it already belongs to someone else's booking, or a different one, refuse it.
    if (row.data.player_id !== player.id || row.data.venue_id !== venue.id || new Date(row.data.starts_at).getTime() !== start.getTime()) return fail("Start the booking again", 409);
    if (row.data.status !== "pending") return fail("This booking has already been paid for", 409);

    const intent = await stripe().paymentIntents.create(
      {
        amount: total,
        currency: "aud",
        automatic_payment_methods: { enabled: true },
        ...(direct ? { application_fee_amount: fee, transfer_data: { destination: accountId } } : {}),
        ...(player.email ? { receipt_email: player.email } : {}),
        description: `Court, one hour: ${venue.name}, ${sayWhen(start)}`,
        metadata: { enkort_venue: venue.id, enkort_attempt: attempt, enkort_booking: row.data.id, enkort_paid_to: direct ? "venue" : "enkort" },
      },
      { idempotencyKey: `enkort-booking-${attempt}` },
    );
    const linked = await db().from("bookings").update({ stripe_payment_intent_id: intent.id }).eq("id", row.data.id);
    if (linked.error) throw new Error(linked.error.message);

    return Response.json({ clientSecret: intent.client_secret, venue: venue.name, when: sayWhen(start), amount: total, court: amount, fee, toVenue: amount, direct });
  } catch (e) {
    console.error("booking-intent", e);
    return fail("Could not start the booking. Try again shortly.", 502);
  }
}
