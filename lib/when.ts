// Court times are Melbourne wall-clock times, whatever the server's or the player's own time zone.
export const ZONE = "Australia/Melbourne";

// The earliest and latest start a player can ask for. This is a limit on the form, not a statement of any venue's hours.
export const FIRST_START = 6 * 60;
export const LAST_START = 21 * 60;
export const DAYS_AHEAD = 28;

const parts = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function wall(at: Date): { date: string; minutes: number } {
  const p = Object.fromEntries(parts.formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export const melbourneDate = (at: Date) => wall(at).date;
// Minutes past midnight in Melbourne at this instant.
export const melbourneMinutes = (at: Date) => wall(at).minutes;

// Turns a Melbourne date (YYYY-MM-DD) and time (HH:MM) into the instant it happens. Null if either is malformed or the time does not exist that day.
export function melbourneInstant(date: unknown, time: unknown): Date | null {
  if (typeof date !== "string" || typeof time !== "string") return null;
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const minutes = Number(t[1]) * 60 + Number(t[2]);
  if (Number(t[1]) > 23 || Number(t[2]) > 59) return null;
  const asUtc = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]));
  // Melbourne is 10 or 11 hours ahead of UTC. Try both and keep the one that reads back as the time asked for.
  for (const hoursAhead of [11, 10]) {
    const guess = new Date(asUtc - hoursAhead * 3600_000);
    const back = wall(guess);
    if (back.date === date && back.minutes === minutes) return guess;
  }
  return null;
}

// Checks a requested start against the form's limits. Returns the reason it is refused, or null if it is fine.
export function startProblem(start: Date, now: Date): string | null {
  const { minutes } = wall(start);
  if (minutes % 30 !== 0) return "Pick a time on the hour or half hour";
  if (minutes < FIRST_START || minutes > LAST_START) return "Pick a start time between 6:00 am and 9:00 pm";
  if (start.getTime() < now.getTime() + 60 * 60_000) return "Pick a time at least an hour from now";
  if (start.getTime() > now.getTime() + (DAYS_AHEAD + 1) * 86_400_000) return `Pick a date within the next ${DAYS_AHEAD} days`;
  return null;
}

export const sayWhen = (at: Date | string) =>
  new Date(at).toLocaleString("en-AU", { timeZone: ZONE, weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
