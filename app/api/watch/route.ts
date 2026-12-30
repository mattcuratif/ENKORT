import venues from "@/data/venues.json";
import { db } from "@/lib/db";
import { fail } from "@/lib/stripe";
import { freeHours } from "@/lib/ta";
import { melbourneDate, melbourneInstant } from "@/lib/when";

export const maxDuration = 60;

// The court watch. Each call reads the free hours at the next batch of venues, for today and tomorrow, and records them.
// Anyone can call it, and that is safe: the database lets a run start only every four minutes, and a run only reads and records.
// It is called every five minutes by a timer in the database.
const STEP = 60;
const watched = (venues as { id: string; ta?: string | null }[]).filter((v) => v.ta).map((v) => ({ id: v.id, ta: v.ta as string }));

export async function POST() {
  try {
    const claim = await db().rpc("claim_watch", { p_step: STEP, p_total: watched.length });
    if (claim.error) throw new Error(claim.error.message);
    if (claim.data === null) return Response.json({ ran: false });
    const start = claim.data as number;
    const batch = Array.from({ length: Math.min(STEP, watched.length) }, (_, i) => watched[(start + i) % watched.length]);
    const now = Date.now();
    const days = [melbourneDate(new Date(now)), melbourneDate(new Date(now + 86_400_000))];
    const totals = { venues: 0, down: 0, seen: 0, taken: 0, reopened: 0 };

    // Twenty readings at a time, so the venues' feed is never asked for much at once.
    const jobs = batch.flatMap((v) => days.map((day) => ({ v, day })));
    for (let i = 0; i < jobs.length; i += 20) {
      await Promise.all(jobs.slice(i, i + 20).map(async ({ v, day }) => {
        const hours = await freeHours(v.ta, day);
        // A feed that cannot be read says nothing about the courts, so nothing is recorded.
        if (!hours) { totals.down++; return; }
        const from = melbourneInstant(day, "00:00");
        // The day ends at the next Melbourne midnight, which is 23 or 25 hours on when the clocks change.
        const to = from && melbourneInstant(melbourneDate(new Date(from.getTime() + 26 * 3_600_000)), "00:00");
        if (!from || !to) return;
        const rows = hours.map((h) => ({ starts_at: melbourneInstant(day, h.time)?.toISOString(), cents: h.cents, courts: h.courts })).filter((r) => r.starts_at);
        const saved = await db().rpc("record_hours", { p_venue: v.id, p_from: from.toISOString(), p_to: to.toISOString(), p_hours: rows });
        if (saved.error) { console.error("watch", v.id, saved.error.message); return; }
        totals.venues++;
        totals.seen += saved.data?.seen ?? 0; totals.taken += saved.data?.taken ?? 0; totals.reopened += saved.data?.reopened ?? 0;
      }));
    }
    return Response.json({ ran: true, from: start, of: watched.length, ...totals });
  } catch (e) {
    console.error("watch", e);
    return fail("The watch could not run", 502);
  }
}
