import { db } from "@/lib/db";
import { isAdmin } from "@/lib/links";
import { fail } from "@/lib/stripe";

// ENKORT staff only. What the court watch has seen at each venue: court hours offered, left unsold, their value, and cancellations.
export async function POST(request: Request) {
  if (!isAdmin(request)) return fail("Not authorised", 401);
  const body = await request.json().catch(() => null);
  const days = [1, 7, 28].includes(body?.days) ? body.days : 7;
  try {
    const [report, state, count] = await Promise.all([
      db().rpc("hours_report", { p_days: days }),
      db().from("watch_state").select("ran_at").eq("id", "hours").maybeSingle(),
      db().from("court_hours").select("venue_id", { count: "exact", head: true }),
    ]);
    if (report.error) throw new Error(report.error.message);
    return Response.json({ days, lastRun: state.data?.ran_at ?? null, rows: count.count ?? 0, venues: report.data ?? [] });
  } catch (e) {
    console.error("admin-hours", e);
    return fail("Could not read the court watch. Has its database script been run?", 502);
  }
}
