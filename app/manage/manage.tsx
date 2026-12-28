"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

// The venue dashboard: the courts, the hours and prices, time blocked out, and the bookings coming up.

type Court = { id?: string; name: string; surface: string | null; indoor: boolean; lights: boolean };
type Hours = { weekday: number; opens: number; closes: number; price_cents: number };
type Block = { id: string; court_id: string | null; starts_at: string; ends_at: string; reason: string | null };
type Booking = { id: string; court_id: string | null; starts_at: string; ends_at: string; status: string; amount_cents: number; fee_cents: number; player: string | null; phone: string | null; email: string | null };
type State = { venue: { id: string; name: string; managed: boolean }; access: { code: string; notes: string }; courts: (Court & { id: string; active: boolean })[]; hours: Hours[]; blocks: Block[]; bookings: Booking[] };
type Mine = { id: string; name: string; suburb: string | null; managed: boolean };

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ORDER = [1, 2, 3, 4, 5, 6, 0]; // the week shown Monday first
const HALVES = Array.from({ length: 49 }, (_, i) => i * 30);
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const clock = (m: number) => (m === 1440 ? "midnight" : `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "am" : "pm"}`);
const money = (cents: number) => "A$" + (cents / 100).toFixed(2);
const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Melbourne", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const time = (iso: string) => new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Melbourne", hour: "numeric", minute: "2-digit" });

export default function Manage() {
  const db = supabase();
  const [mine, setMine] = useState<Mine[] | null>(null);
  const [state, setState] = useState<State | null>(null);
  const [courts, setCourts] = useState<Court[]>([]);
  const [hours, setHours] = useState<(Hours & { dollars: string })[]>([]);
  const [note, setNote] = useState<{ where: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const token = useCallback(async () => {
    if (!db) return null;
    const { data } = await db.auth.getSession();
    return data.session?.access_token ?? null;
  }, [db]);

  const show = useCallback((s: State) => {
    setState(s);
    setCourts(s.courts.filter((c) => c.active).map(({ id, name, surface, indoor, lights }) => ({ id, name, surface, indoor, lights })));
    setHours(s.hours.map((h) => ({ ...h, dollars: (h.price_cents / 100).toFixed(2).replace(/\.00$/, "") })));
  }, []);

  const open = useCallback(async (venueId: string) => {
    const t = await token();
    if (!t) return location.replace("/login");
    const res = await fetch(`/api/manage?venueId=${encodeURIComponent(venueId)}`, { headers: { Authorization: `Bearer ${t}` } });
    if (res.ok) show(await res.json());
  }, [token, show]);

  useEffect(() => {
    if (!db) return;
    (async () => {
      const t = await token();
      if (!t) return location.replace("/login");
      const res = await fetch("/api/manage", { headers: { Authorization: `Bearer ${t}` } });
      const list: Mine[] = res.ok ? (await res.json()).venues : [];
      setMine(list);
      if (list.length === 1) open(list[0].id);
    })();
  }, [db, token, open]);

  // Sends one change and shows the venue as it now stands. where says which section the result is shown under.
  async function send(where: string, body: Record<string, unknown>, done: string) {
    if (!state) return;
    setBusy(true); setNote(null);
    try {
      const t = await token();
      if (!t) return location.replace("/login");
      const res = await fetch("/api/manage", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${t}` }, body: JSON.stringify({ venueId: state.venue.id, ...body }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save");
      show(data);
      setNote({ where, text: done });
    } catch (e) {
      setNote({ where, text: e instanceof Error ? e.message : "Could not save" });
    } finally {
      setBusy(false);
    }
  }
  const said = (where: string) => <div role="status">{note?.where === where && <p className="formnote">{note.text}</p>}</div>;

  if (!db) return <p className="lede">Sign in is not switched on for this site yet.</p>;
  if (mine === null) return <p className="lede">Loading.</p>;
  if (mine.length === 0) return (<><h1 className="title">No venue yet.</h1><p className="lede">This login is not linked to a venue. Ask ENKORT to link it and it will show here.</p></>);
  if (!state) return (
    <>
      <h1 className="title">Pick a venue.</h1>
      <div className="list">{mine.map((v) => <button className="row rowbtn" key={v.id} onClick={() => open(v.id)}><span>{v.name}{v.suburb ? `, ${v.suburb}` : ""}</span><span>{v.managed ? "On" : "Off"}</span></button>)}</div>
    </>
  );

  const court = (id: string | null) => (id ? state.courts.find((c) => c.id === id)?.name ?? "Court" : "All courts");
  const paid = state.bookings.filter((b) => b.status === "paid");

  function saveHours() {
    const rows = [];
    for (const h of hours) {
      const price = Math.round(Number(h.dollars) * 100);
      if (!Number.isFinite(price) || price < 100) return setNote({ where: "hours", text: "Every row needs a price for an hour, A$1 or more." });
      rows.push({ weekday: h.weekday, opens: h.opens, closes: h.closes, price_cents: price });
    }
    send("hours", { action: "hours", hours: rows }, "Hours and prices saved.");
  }

  function block(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    send("blocks", { action: "block", date: f.get("date"), from: f.get("from"), to: f.get("to"), courtId: f.get("court") || null, reason: f.get("reason") }, "Blocked out.");
  }

  return (
    <>
      <h1 className="title">{state.venue.name}</h1>
      {mine.length > 1 && <button className="back linkish" onClick={() => setState(null)}>Change venue</button>}

      <div className="sec">
        <div className="eyebrow">Bookings on ENKORT</div>
        <p className="note">{state.venue.managed ? "On. Players see your free hours and book and pay on ENKORT." : "Off. Add your courts and hours below, then switch on."}</p>
        <button className="cta" disabled={busy} onClick={() => send("managed", { action: "managed", on: !state.venue.managed }, state.venue.managed ? "Switched off. No new bookings will be taken." : "Switched on.")}>{state.venue.managed ? "Switch off" : "Switch on"}</button>
        {said("managed")}
      </div>

      <div className="sec">
        <div className="eyebrow">Coming up</div>
        {paid.length === 0 ? <p className="note">No bookings coming up.</p> : paid.map((b) => (
          <div className="kv" key={b.id}>
            <span>{when(b.starts_at)} to {time(b.ends_at)}, {court(b.court_id)}<br /><small>{[b.player, b.phone, b.email].filter(Boolean).join(" · ") || "Player details not given"}</small></span>
            <span>{money(b.amount_cents)}</span>
          </div>
        ))}
      </div>

      <div className="sec panel">
        <div className="eyebrow">Courts</div>
        {courts.map((c, i) => (
          <div className="mrow" key={c.id ?? `new${i}`}>
            <input aria-label="Court name" placeholder="Court name" value={c.name} onChange={(e) => setCourts(courts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <input aria-label="Surface" placeholder="Surface" value={c.surface ?? ""} onChange={(e) => setCourts(courts.map((x, j) => (j === i ? { ...x, surface: e.target.value } : x)))} />
            <label className="tick"><input type="checkbox" checked={c.lights} onChange={(e) => setCourts(courts.map((x, j) => (j === i ? { ...x, lights: e.target.checked } : x)))} /> Lights</label>
            <label className="tick"><input type="checkbox" checked={c.indoor} onChange={(e) => setCourts(courts.map((x, j) => (j === i ? { ...x, indoor: e.target.checked } : x)))} /> Indoor</label>
            <button className="linkish" onClick={() => setCourts(courts.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <button className="linkish" onClick={() => setCourts([...courts, { name: `Court ${courts.length + 1}`, surface: courts.at(-1)?.surface ?? "", indoor: courts.at(-1)?.indoor ?? false, lights: courts.at(-1)?.lights ?? false }])}>Add a court</button>
        <button className="cta" disabled={busy} onClick={() => send("courts", { action: "courts", courts }, "Courts saved.")}>Save courts</button>
        {said("courts")}
      </div>

      <div className="sec panel">
        <div className="eyebrow">Hours and prices</div>
        <p className="note">The price is for one hour on one court. Add a second row to a day for a different price at a different time, such as evenings.</p>
        {ORDER.map((d) => (
          <div key={d}>
            <label>{DAYS[d]}</label>
            {hours.map((h, i) => h.weekday !== d ? null : (
              <div className="mrow" key={i}>
                <select aria-label={`${DAYS[d]} opens`} value={h.opens} onChange={(e) => setHours(hours.map((x, j) => (j === i ? { ...x, opens: Number(e.target.value) } : x)))}>{HALVES.slice(0, -2).map((m) => <option key={m} value={m}>{clock(m)}</option>)}</select>
                <select aria-label={`${DAYS[d]} closes`} value={h.closes} onChange={(e) => setHours(hours.map((x, j) => (j === i ? { ...x, closes: Number(e.target.value) } : x)))}>{HALVES.slice(2).map((m) => <option key={m} value={m}>{clock(m)}</option>)}</select>
                <input aria-label={`${DAYS[d]} price for an hour, in dollars`} inputMode="decimal" placeholder="A$ an hour" value={h.dollars} onChange={(e) => setHours(hours.map((x, j) => (j === i ? { ...x, dollars: e.target.value } : x)))} />
                <button className="linkish" onClick={() => setHours(hours.filter((_, j) => j !== i))}>Remove</button>
              </div>
            ))}
            {!hours.some((h) => h.weekday === d) && <p className="note">Closed.</p>}
            <button className="linkish" onClick={() => {
              const last = hours.filter((h) => h.weekday === d).at(-1);
              const opens = last ? Math.min(last.closes, 1380) : 420;
              setHours([...hours, { weekday: d, opens, closes: last ? 1440 > opens + 60 ? Math.min(opens + 240, 1440) : 1440 : 1320, price_cents: 0, dollars: last?.dollars ?? "" }]);
            }}>Add hours</button>
            {d === 1 && hours.some((h) => h.weekday === 1) && <button className="linkish" onClick={() => setHours(ORDER.flatMap((x) => hours.filter((h) => h.weekday === 1).map((h) => ({ ...h, weekday: x }))))}>Copy Monday to every day</button>}
          </div>
        ))}
        <button className="cta" disabled={busy} onClick={saveHours}>Save hours and prices</button>
        {said("hours")}
      </div>

      <form className="sec panel" key={`${state.access.code}|${state.access.notes}`} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); send("access", { action: "access", code: f.get("code"), notes: f.get("notes") }, "Saved. Players see this once they have paid."); }}>
        <div className="eyebrow">Getting in</div>
        <p className="note">Your gate code and anything a player needs to know on arrival. It is sent with each paid booking and never shown publicly.</p>
        <label htmlFor="gcode">Gate code</label>
        <input id="gcode" name="code" maxLength={40} defaultValue={state.access.code} autoComplete="off" />
        <label htmlFor="gnotes">Access instructions</label>
        <textarea id="gnotes" name="notes" rows={4} maxLength={1200} defaultValue={state.access.notes} placeholder="Which gate for which courts, how the lights work, where to park." />
        <button className="cta" type="submit" disabled={busy}>Save</button>
        {said("access")}
      </form>

      <form className="sec panel" onSubmit={block}>
        <div className="eyebrow">Block out time</div>
        <p className="note">For coaching, competition, maintenance or anything else you are not selling. Players will not see these times.</p>
        {state.blocks.map((b) => (
          <div className="kv" key={b.id}>
            <span>{when(b.starts_at)} to {time(b.ends_at)}, {court(b.court_id)}{b.reason ? `, ${b.reason}` : ""}</span>
            <button type="button" className="linkish" onClick={() => send("blocks", { action: "unblock", id: b.id }, "Block-out removed.")}>Remove</button>
          </div>
        ))}
        <label htmlFor="bdate">Date</label>
        <input id="bdate" name="date" type="date" required />
        <div className="mrow">
          <select name="from" aria-label="From" defaultValue="09:00">{HALVES.slice(0, -1).map((m) => <option key={m} value={hhmm(m)}>{clock(m)}</option>)}</select>
          <select name="to" aria-label="To" defaultValue="12:00">{HALVES.slice(1, -1).map((m) => <option key={m} value={hhmm(m)}>{clock(m)}</option>)}</select>
        </div>
        <label htmlFor="bcourt">Court</label>
        <select id="bcourt" name="court" defaultValue=""><option value="">All courts</option>{state.courts.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <label htmlFor="breason">Reason (only you see this)</label>
        <input id="breason" name="reason" maxLength={120} />
        <button className="cta" type="submit" disabled={busy}>Block out</button>
        {said("blocks")}
      </form>
    </>
  );
}
