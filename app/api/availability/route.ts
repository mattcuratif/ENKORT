import { type NextRequest } from "next/server";
import { connectionFor } from "@/lib/connectors";
import { bookingFee } from "@/lib/fee";
import { isManaged, managedFreeHours } from "@/lib/managed";
import { freeHours } from "@/lib/ta";
import { liveMode } from "@/lib/stripe";
import { accountIdFor, findVenue, transfersStatus } from "@/lib/venue-accounts";
import { melbourneInstant, startProblem } from "@/lib/when";

// The start times a player can book at a venue on one day.
// live: false means ENKORT has no availability feed for this venue. down: true means it has one and could not read it just now.
export async function GET(request: NextRequest) {
  const venue = findVenue(request.nextUrl.searchParams.get("venueId"));
  const date = request.nextUrl.searchParams.get("date") ?? "";
  if (!venue) return Response.json({ error: "Unknown venue" }, { status: 404 });
  // Three kinds of venue: one ENKORT can see through Tennis Australia's feed, one that takes its bookings on ENKORT, and the rest.
  let hours, link;
  // A venue that has switched on bookings on ENKORT is read from ENKORT's own calendar, whatever other system it also uses.
  const managed = await isManaged(venue.id);
  // open: whether a player can pay for a court here. In the sandbox, anywhere. With real money, only a venue that runs its calendar on ENKORT and is paid directly.
  let open = !liveMode();
  if (!open && managed) {
    const account = await accountIdFor(venue.id).catch(() => null);
    open = account !== null && (await transfersStatus(account).catch(() => "")) === "active";
  }
  if (managed) hours = await managedFreeHours(venue.id, date).catch((e) => { console.error("availability", venue.id, e); return null; });
  else if (venue.ta) hours = await freeHours(venue.ta, date);
  else if ((link = await connectionFor(venue.id))) hours = await link.connector.freeHours(link.connection, date).catch((e) => { console.error("availability", venue.id, e); return null; });
  else return Response.json({ live: false, open, fee: venue.price ? bookingFee(Math.round(venue.price * 100)) : null });
  if (!hours) return Response.json({ live: true, down: true, times: [], open }, { status: 502 });
  const now = new Date();
  // Only what ENKORT will accept: on the hour or half hour, inside the form's limits, at least an hour away.
  // Each hour carries ENKORT's booking fee, so the player sees the full price before choosing.
  const times = hours.filter((h) => {
    const at = melbourneInstant(date, h.time);
    return at !== null && startProblem(at, now) === null;
  }).map((h) => ({ ...h, fee: bookingFee(h.cents) }));
  return Response.json({ live: true, times, open }, { headers: { "Cache-Control": "no-store" } });
}
