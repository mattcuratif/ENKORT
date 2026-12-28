"use client";

import { useEffect, useRef, useState } from "react";
import suburbs from "@/data/suburbs.json";
import CourtMap from "./map";
import { track } from "@/lib/track";

const SUBURBS = suburbs as [string, number, number][];

type Hint = { id: string | null; main: string; sub: string };

export type Court = { id: string; name: string; place: string; note: string | null; price: number | null; from?: boolean; lat: number; lng: number };

const PER_PAGE = 20;

const money = (n: number) => "A$" + (n % 1 ? n.toFixed(2) : n);

function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * r) / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLng - aLng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export default function Courts({ priced, listed, clubs = [], free = [], mapKey, exact, children }: { priced: Court[]; listed: Court[]; clubs?: Court[]; free?: Court[]; mapKey?: string; exact?: boolean; children?: React.ReactNode }) {
  const [view, setView] = useState<"list" | "map">("list");
  const [mapDown, setMapDown] = useState(false);
  const [here, setHere] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [typed, setTyped] = useState("");
  const [page, setPage] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  // A new location reorders the list, so it starts again from the first page.
  useEffect(() => { setPage(0); if (here) track("search"); }, [here]);
  const [miss, setMiss] = useState(false);
  const [finding, setFinding] = useState(false);
  const [hints, setHints] = useState<Hint[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const ask = useRef(0);
  const token = useRef("");
  const [state, setState] = useState<"idle" | "asking" | "denied" | "unsupported">("idle");

  const locate = () => {
    if (!navigator.geolocation) return setState("unsupported");
    setState("asking");
    navigator.geolocation.getCurrentPosition(
      (p) => { setHere({ lat: p.coords.latitude, lng: p.coords.longitude, label: "your location" }); setState("idle"); },
      () => setState("denied"),
      { maximumAge: 300000, timeout: 10000 },
    );
  };

  // If the player has already allowed location for this site, sort straight away without asking again.
  useEffect(() => {
    navigator.permissions?.query({ name: "geolocation" }).then((s) => { if (s.state === "granted") locate(); }).catch(() => {});
  }, []);

  const suburb = (value: string) => {
    const hit = SUBURBS.find((x) => x[0].toLowerCase() === value.trim().toLowerCase());
    if (hit) { setHere({ lat: hit[1], lng: hit[2], label: hit[0] }); setTyped(hit[0]); setMiss(false); setState("idle"); }
    return !!hit;
  };

  const where = async (body: { q: string; placeId?: string }) => {
    setFinding(true);
    try {
      const res = await fetch("/api/where", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, token: token.current }) });
      if (res.ok) {
        const at = await res.json();
        setHere({ lat: at.lat, lng: at.lng, label: at.label }); setMiss(false); setState("idle");
        return true;
      }
    } catch { /* the caller falls back to the suburb list */ } finally { setFinding(false); token.current = ""; }
    return false;
  };

  // A suburb on the built-in list is matched on this device. Anything else (a street address, a postcode,
  // a landmark) is looked up, with the suburb list as the fallback if the lookup is unavailable.
  const pick = async (value: string) => {
    const q = value.trim();
    setOpen(false); ask.current++;
    if (!q || finding || suburb(q)) return;
    if (await where({ q })) return;
    const near = SUBURBS.find((x) => x[0].toLowerCase().startsWith(q.toLowerCase()));
    if (near) suburb(near[0]); else setMiss(true);
  };

  const localHints = (q: string): Hint[] =>
    SUBURBS.filter((x) => x[0].toLowerCase().startsWith(q.toLowerCase())).slice(0, 5).map((x) => ({ id: null, main: x[0], sub: "Suburb" }));

  // Suggestions as the player types: addresses from Google, or matching suburbs if that is unavailable.
  const type = (value: string) => {
    setTyped(value); setMiss(false); setActive(-1);
    const q = value.trim();
    const mine = ++ask.current;
    if (q.length < 3) { setHints([]); setOpen(false); return; }
    if (!token.current) token.current = crypto.randomUUID();
    setTimeout(async () => {
      if (mine !== ask.current) return;
      let found: Hint[] = [];
      try {
        const res = await fetch("/api/suggest", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q, token: token.current }) });
        if (res.ok) found = (await res.json()).suggestions ?? [];
      } catch { /* suburbs below */ }
      if (mine !== ask.current) return;
      if (!found.length) found = localHints(q);
      setHints(found); setOpen(found.length > 0);
    }, 220);
  };

  const choose = async (h: Hint) => {
    setOpen(false); ask.current++;
    const text = h.sub && h.id ? `${h.main}, ${h.sub}` : h.main;
    setTyped(text);
    if (!h.id) { suburb(h.main); return; }
    if (!(await where({ q: text, placeId: h.id }))) setMiss(true);
  };

  const keys = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || !hints.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => (i + 1) % hints.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (i <= 0 ? hints.length - 1 : i - 1)); }
    else if (e.key === "Enter" && active >= 0) { e.preventDefault(); choose(hints[active]); }
    else if (e.key === "Escape") setOpen(false);
  };

  const order = (xs: Court[]) =>
    here ? [...xs].map((c) => ({ c, d: km(here.lat, here.lng, c.lat, c.lng) })).sort((a, b) => a.d - b.d) : xs.map((c) => ({ c, d: null as number | null }));

  // The four groups run one after another, 20 venues to a page. A group's heading shows on each page that holds some of it.
  const groups = [
    { title: null as string | null, rows: order(priced) },
    { title: "More venues, price not published", rows: order(listed) },
    { title: "Free public courts, no booking", rows: order(free) },
    { title: "More courts and clubs, public hire not yet confirmed", rows: order(clubs) },
  ];
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const at = Math.min(page, pages - 1);
  let skip = at * PER_PAGE, room = PER_PAGE;
  const shown = groups.flatMap((g) => {
    const rows = g.rows.slice(skip, skip + room);
    skip = Math.max(0, skip - g.rows.length);
    room -= rows.length;
    return rows.length ? [{ title: g.title, rows }] : [];
  });
  const turn = (to: number) => { setPage(to); top.current?.scrollIntoView({ block: "start" }); };

  const row = ({ c, d }: { c: Court; d: number | null }) => (
    <a className="row" key={c.id} href={`/venue/${c.id}`}>
      <div>
        <strong>{c.name}</strong>
        <span>{c.place}{d !== null ? ` · ${d < 10 ? d.toFixed(1) : Math.round(d)} km` : ""}{c.note ? ` · for ${c.note}` : ""}</span>
      </div>
      {c.price ? <div className="price">{c.from && <small>from </small>}{money(c.price)}</div> : <div className="pill">View</div>}
    </a>
  );

  return (
    <div className="home">
      <div className="side">
      {children}
      <form className="where" onSubmit={(e) => { e.preventDefault(); pick(typed); }}>
        <label htmlFor="suburb">Where are you?</label>
        <div className="wherebox">
          <input id="suburb" value={typed} placeholder="Your address or suburb" autoComplete="off" enterKeyHint="search"
            role="combobox" aria-expanded={open} aria-controls="hints" aria-autocomplete="list" aria-activedescendant={active >= 0 ? `hint-${active}` : undefined}
            onChange={(e) => type(e.target.value)} onKeyDown={keys} onFocus={() => hints.length > 0 && setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
          <button type="submit" disabled={finding}>{finding ? "…" : "Go"}</button>
          {open && (
            <ul className="hints" id="hints" role="listbox" aria-label="Matching addresses">
              {hints.map((h, i) => (
                <li key={(h.id ?? "s") + h.main} id={`hint-${i}`} role="option" aria-selected={i === active} className={i === active ? "on" : undefined}
                  onMouseDown={(e) => { e.preventDefault(); choose(h); }} onMouseEnter={() => setActive(i)}>
                  <strong>{h.main}</strong>{h.sub && <span>{h.sub}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </form>
      <button className="uselocation" onClick={locate} disabled={state === "asking"}>
        {state === "asking" ? "Finding you…" : "or use my location"}
      </button>
      <div role="status">
        {miss && <p className="note">We couldn't find that. Try your street address with the suburb.</p>}
        {state === "denied" && <p className="note">Location is off for this site, so type your address above.</p>}
        {state === "unsupported" && <p className="note">This browser can't share your location, so type your address above.</p>}
        {here && <p className="note">Nearest to {here.label} first. {exact ? "Distances are in a straight line." : "Distances run between suburb centres."}</p>}
        {mapDown && <p className="note">The map can't load right now, so here is the list.</p>}
      </div>
      </div>
      <div className="results">
        {mapKey && !mapDown && (
          <div className="views" role="group" aria-label="Show courts as">
            <button aria-pressed={view === "list"} onClick={() => setView("list")}>List</button>
            <button aria-pressed={view === "map"} onClick={() => setView("map")}>Map</button>
          </div>
        )}
        {mapKey && !mapDown && view === "map" && (
          <CourtMap mapKey={mapKey} courts={[...priced, ...listed, ...free, ...clubs]} here={here} onFail={() => { setMapDown(true); setView("list"); }} />
        )}
        <div ref={top} className={view === "map" ? "under" : undefined} style={{ scrollMarginTop: 12 }}>
        {shown.map((g) => (
          <div key={g.title ?? "priced"}>
            {g.title && <div className="sec eyebrow">{g.title}</div>}
            <div className="list" style={g.title ? { marginTop: 12 } : undefined}>{g.rows.map(row)}</div>
          </div>
        ))}
        {pages > 1 && (
          <nav className="pager" aria-label="Pages of courts">
            <button className="pillbtn" disabled={at === 0} onClick={() => turn(at - 1)}>Previous</button>
            <span>Page {at + 1} of {pages}</span>
            <button className="pillbtn" disabled={at >= pages - 1} onClick={() => turn(at + 1)}>Next</button>
          </nav>
        )}
        </div>
      </div>
    </div>
  );
}
