import type { FreeHour } from "../ta";
import type { Connection, Connector, Person, Placed } from "./types";

// Mindbody Public API v6. A court hour is an appointment: a session type at a location, with a staff member or resource standing for the court.
// ENKORT takes the payment itself, so appointments are added without Mindbody's own payment step.
//
// Needs, in the site's settings: MINDBODY_API_KEY, and MINDBODY_USERNAME and MINDBODY_PASSWORD (the source credentials Mindbody issues with the key).
// Each venue's owner must also have switched ENKORT on for their site in Mindbody.
// Per venue (venue_connections.config): siteId, locationId, sessionTypeId, priceCents, and optionally staffIds.
//
// NOT YET RUN AGAINST MINDBODY. Endpoints and body fields follow the published v6 reference; the query parameter spelling ("request.x")
// and the exact shape of error replies are to be confirmed on the first call to Mindbody's sandbox site.

const BASE = "https://api.mindbodyonline.com/public/v6";

type Config = { siteId: string; locationId: number; sessionTypeId: number; priceCents: number; staffIds?: number[] };

function config(c: Connection): Config {
  const k = c.config as Partial<Config>;
  if (!k.siteId || !Number.isInteger(k.locationId) || !Number.isInteger(k.sessionTypeId) || !Number.isInteger(k.priceCents)) throw new Error(`Mindbody is not fully set up for ${c.venueId}`);
  return k as Config;
}

// A staff token for one site, kept for 20 minutes. Mindbody asks for it on anything that reads or changes bookings.
const tokens = new Map<string, { token: string; until: number }>();

async function call(siteId: string, path: string, init: { method?: string; query?: Record<string, string | string[]>; body?: unknown; auth?: boolean } = {}) {
  const key = process.env.MINDBODY_API_KEY;
  if (!key) throw new Error("MINDBODY_API_KEY is not set");
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(init.query ?? {})) for (const one of [v].flat()) url.searchParams.append(k, one);
  const headers: Record<string, string> = { "Api-Key": key, SiteId: siteId, "Content-Type": "application/json" };
  if (init.auth !== false) headers.authorization = await token(siteId);
  const res = await fetch(url, { method: init.method ?? "GET", headers, body: init.body ? JSON.stringify(init.body) : undefined, signal: AbortSignal.timeout(12000) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`Mindbody ${path} ${res.status}: ${data?.Error?.Message ?? "no detail"}`);
  return data;
}

async function token(siteId: string): Promise<string> {
  const held = tokens.get(siteId);
  if (held && held.until > Date.now()) return held.token;
  const Username = process.env.MINDBODY_USERNAME, Password = process.env.MINDBODY_PASSWORD;
  if (!Username || !Password) throw new Error("MINDBODY_USERNAME and MINDBODY_PASSWORD are not set");
  const data = await call(siteId, "/usertoken/issue", { method: "POST", body: { Username, Password }, auth: false });
  if (!data?.AccessToken) throw new Error("Mindbody gave no access token");
  tokens.set(siteId, { token: data.AccessToken, until: Date.now() + 20 * 60_000 });
  return data.AccessToken;
}

type Availability = { Staff?: { Id?: number; Name?: string }; StartDateTime?: string; EndDateTime?: string; BookableEndDateTime?: string };

// Mindbody gives times in the site's own clock with no zone, such as 2026-12-30T07:00:00. Minutes past midnight on the asked-for date.
const minutes = (stamp: string | undefined, date: string) => (stamp && stamp.startsWith(date) ? Number(stamp.slice(11, 13)) * 60 + Number(stamp.slice(14, 16)) : null);
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

async function windows(k: Config, date: string): Promise<Availability[]> {
  const data = await call(k.siteId, "/appointment/bookableitems", {
    query: {
      "request.sessionTypeIds": String(k.sessionTypeId),
      "request.locationIds": String(k.locationId),
      "request.startDate": date,
      "request.endDate": date,
      "request.limit": "200",
      ...(k.staffIds?.length ? { "request.staffIds": k.staffIds.map(String) } : {}),
    },
  });
  return (data?.Availabilities ?? []) as Availability[];
}

// The courts free for the hour starting at each half hour. Each availability is a stretch one court (staff member) is free for.
function courtsByStart(list: Availability[], date: string): Map<number, { id: number; name: string | null }[]> {
  const out = new Map<number, { id: number; name: string | null }[]>();
  for (const a of list) {
    const from = minutes(a.StartDateTime, date), to = minutes(a.EndDateTime, date), last = minutes(a.BookableEndDateTime, date);
    if (from === null || to === null || a.Staff?.Id == null) continue;
    for (let m = Math.ceil(from / 30) * 30; m + 60 <= to && (last === null || m <= last); m += 30) {
      const courts = out.get(m) ?? [];
      if (!courts.some((c) => c.id === a.Staff!.Id)) courts.push({ id: a.Staff.Id, name: a.Staff.Name ?? null });
      out.set(m, courts);
    }
  }
  return out;
}

export const mindbody: Connector = {
  platform: "mindbody",
  ready: () => Boolean(process.env.MINDBODY_API_KEY && process.env.MINDBODY_USERNAME && process.env.MINDBODY_PASSWORD),

  async freeHours(c, date): Promise<FreeHour[]> {
    const k = config(c);
    const by = courtsByStart(await windows(k, date), date);
    return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([m, courts]) => ({ time: hhmm(m), cents: k.priceCents, courts: courts.length }));
  },

  async account(c, who: Person): Promise<string> {
    const k = config(c);
    const found = await call(k.siteId, "/client/clients", { query: { "request.searchText": who.email, "request.limit": "20" } });
    const match = (found?.Clients ?? []).find((x: { Email?: string; Id?: string }) => (x.Email ?? "").toLowerCase() === who.email.toLowerCase());
    if (match?.Id) return String(match.Id);
    const [first, ...rest] = (who.name ?? "").trim().split(/\s+/).filter(Boolean);
    const made = await call(k.siteId, "/client/addclient", { method: "POST", body: { FirstName: first || "ENKORT", LastName: rest.join(" ") || "Player", Email: who.email, MobilePhone: who.phone ?? undefined } });
    if (!made?.Client?.Id) throw new Error("Mindbody did not return the new client");
    return String(made.Client.Id);
  },

  async book(c, accountId, date, time, note, dryRun): Promise<Placed> {
    const k = config(c);
    const start = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    const court = courtsByStart(await windows(k, date), date).get(start)?.[0];
    if (!court) throw new Error("That hour is no longer free at the venue");
    const data = await call(k.siteId, "/appointment/addappointment", {
      method: "POST",
      body: { ClientId: accountId, LocationId: k.locationId, SessionTypeId: k.sessionTypeId, StaffId: court.id, StartDateTime: `${date}T${time}:00`, Duration: 60, ApplyPayment: false, SendEmail: false, Notes: note, Test: dryRun },
    });
    const id = data?.Appointment?.Id;
    if (!dryRun && id == null) throw new Error("Mindbody did not return the appointment");
    return { ref: String(id ?? ""), court: court.name };
  },

  async cancel(c, ref): Promise<void> {
    const k = config(c);
    await call(k.siteId, "/appointment/updateappointment", { method: "POST", body: { AppointmentId: Number(ref), Execute: "cancel", SendEmail: false } });
  },
};

// A step-by-step run against Mindbody's shared sandbox site (-99), using the same calls a real booking uses.
// Nothing real is touched: the sandbox is wiped nightly and the booking step asks Mindbody to check only (Test: true).
export type SandboxStep = { step: string; ok: boolean; detail: string };

export async function sandboxRun(): Promise<SandboxStep[]> {
  const siteId = "-99";
  const steps: SandboxStep[] = [];
  const note = (step: string, ok: boolean, detail: string) => { steps.push({ step, ok, detail }); return ok; };
  const say = (e: unknown) => (e instanceof Error ? e.message : String(e));

  if (!mindbody.ready()) { note("Keys", false, "MINDBODY_API_KEY, MINDBODY_USERNAME and MINDBODY_PASSWORD must all be set for this deployment"); return steps; }
  note("Keys", true, "All three are set");

  try { await token(siteId); note("Sign in", true, "Mindbody issued a staff token"); }
  catch (e) { note("Sign in", false, say(e)); return steps; }

  let locationId: number | null = null;
  try {
    const d = await call(siteId, "/site/locations");
    const all = (d?.Locations ?? []) as { Id?: number; Name?: string }[];
    locationId = all.find((l) => Number.isInteger(l.Id))?.Id ?? null;
    if (!note("Locations", locationId !== null, locationId !== null ? `${all.length} found; using ${all[0]?.Name ?? locationId} (${locationId})` : "None returned")) return steps;
  } catch (e) { note("Locations", false, say(e)); return steps; }

  let types: { Id: number; Name?: string }[] = [];
  try {
    const d = await call(siteId, "/site/sessiontypes", { query: { "request.limit": "200" } });
    const all = (d?.SessionTypes ?? []) as { Id?: number; Name?: string; Type?: string }[];
    types = all.filter((t) => Number.isInteger(t.Id) && /appointment/i.test(t.Type ?? "")) as { Id: number; Name?: string }[];
    if (!note("Appointment types", types.length > 0, `${all.length} session types, ${types.length} are appointments`)) return steps;
  } catch (e) { note("Appointment types", false, say(e)); return steps; }

  // Looks for any free hour in the next seven days, trying up to eight appointment types.
  const day = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne" }).format(new Date(Date.now() + n * 86_400_000));
  let found: { c: Connection; date: string; time: string; courts: number; type: string } | null = null;
  let asked = 0, lastError = "";
  search: for (const t of types.slice(0, 8)) {
    const c: Connection = { venueId: "mindbody-sandbox", platform: "mindbody", config: { siteId, locationId: locationId!, sessionTypeId: t.Id, priceCents: 3000 } };
    for (let n = 1; n <= 7; n += 3) {
      asked++;
      try {
        const hours = await mindbody.freeHours(c, day(n));
        if (hours.length) { found = { c, date: day(n), time: hours[0].time, courts: hours[0].courts, type: t.Name ?? String(t.Id) }; break search; }
      } catch (e) { lastError = say(e); break search; }
    }
  }
  if (!note("Free hours", found !== null, found ? `"${found.type}" on ${found.date}: first free hour ${found.time}, ${found.courts} free` : lastError || `No free hour in ${asked} lookups`)) return steps;

  let accountId = "";
  try {
    accountId = await mindbody.account(found!.c, { id: "sandbox", email: "sandbox-check@enkort.com", name: "Enkort Sandbox", phone: null });
    note("Player account", true, `Client ${accountId}`);
  } catch (e) { note("Player account", false, say(e)); return steps; }

  try {
    const placed = await mindbody.book(found!.c, accountId, found!.date, found!.time, "ENKORT sandbox check", true);
    note("Booking check", true, `Mindbody would take ${found!.date} ${found!.time}${placed.court ? ` with ${placed.court}` : ""}. Nothing was saved.`);
  } catch (e) { note("Booking check", false, say(e)); }
  return steps;
}
