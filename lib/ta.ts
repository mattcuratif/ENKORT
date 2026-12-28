import { cacheLife } from "next/cache";

// Free court time at venues that take bookings through Tennis Australia's system (Clubspark).
// Read from the feed behind Tennis Australia's own court finder. It needs no key. It is theirs, so it can change or close without notice:
// every reader of this file must cope with it being down.
const FEED = "https://api.tennis.com.au/bkjr/v1/api/court-hire/venue-availability";

// One start time on one day: the cheapest court free for an hour from then, and how many courts are.
export type FreeHour = { time: string; cents: number; courts: number };

type FeedItem = { slot?: { startDate?: string; availableDurations?: { duration?: number; available?: boolean; price?: number }[] } };

async function read(taId: string, date: string): Promise<FreeHour[]> {
  "use cache";
  // A minute old at most when it is served; never kept past five.
  cacheLife({ stale: 30, revalidate: 60, expire: 300 });
  const res = await fetch(`${FEED}?venueId=${taId}&fromDate=${date}T00:00:00&facilityType=tennis`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`availability feed ${res.status}`);
  const data = await res.json();
  const day = (data?.availability ?? []).find((d: { date?: string }) => d?.date === date);
  const byTime = new Map<string, FreeHour>();
  for (const item of (day?.items ?? []) as FeedItem[]) {
    const start = item.slot?.startDate;
    const hour = (item.slot?.availableDurations ?? []).find((d) => d.duration === 60 && d.available === true && typeof d.price === "number");
    if (typeof start !== "string" || !start.startsWith(date + "T") || !hour) continue;
    const time = start.slice(11, 16);
    const cents = Math.round(hour.price! * 100);
    const seen = byTime.get(time);
    if (seen) byTime.set(time, { time, cents: Math.min(seen.cents, cents), courts: seen.courts + 1 });
    else byTime.set(time, { time, cents, courts: 1 });
  }
  return [...byTime.values()].sort((a, b) => a.time.localeCompare(b.time));
}

// The free hours at a venue on a Melbourne date (YYYY-MM-DD), or null when the feed cannot be read.
export async function freeHours(taId: string, date: string): Promise<FreeHour[] | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(taId) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  try {
    return await read(taId, date);
  } catch (e) {
    console.error("availability", taId, date, e);
    return null;
  }
}
