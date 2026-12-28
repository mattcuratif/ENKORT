import { type NextRequest } from "next/server";
import { freeHours } from "@/lib/ta";
import { findVenue } from "@/lib/venue-accounts";
import { melbourneInstant, startProblem } from "@/lib/when";

// The start times a player can book at a venue on one day.
// live: false means ENKORT has no availability feed for this venue. down: true means it has one and could not read it just now.
export async function GET(request: NextRequest) {
  const venue = findVenue(request.nextUrl.searchParams.get("venueId"));
  const date = request.nextUrl.searchParams.get("date") ?? "";
  if (!venue) return Response.json({ error: "Unknown venue" }, { status: 404 });
  if (!venue.ta) return Response.json({ live: false });
  const hours = await freeHours(venue.ta, date);
  if (!hours) return Response.json({ live: true, down: true, times: [] }, { status: 502 });
  const now = new Date();
  // Only what ENKORT will accept: on the hour or half hour, inside the form's limits, at least an hour away.
  const times = hours.filter((h) => {
    const at = melbourneInstant(date, h.time);
    return at !== null && startProblem(at, now) === null;
  });
  return Response.json({ live: true, times }, { headers: { "Cache-Control": "no-store" } });
}
