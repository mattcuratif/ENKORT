"use client";

import { useEffect, useState } from "react";
import suburbs from "@/data/suburbs.json";
import CourtMap from "./map";

const SUBURBS = suburbs as [string, number, number][];

export type Court = { id: string; name: string; place: string; note: string | null; price: number | null; lat: number; lng: number };

const money = (n: number) => "A$" + (n % 1 ? n.toFixed(2) : n);

function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * r) / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLng - aLng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export default function Courts({ priced, listed, mapKey, exact, children }: { priced: Court[]; listed: Court[]; mapKey?: string; exact?: boolean; children?: React.ReactNode }) {
  const [view, setView] = useState<"list" | "map">("list");
  const [mapDown, setMapDown] = useState(false);
  const [here, setHere] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [typed, setTyped] = useState("");
  const [miss, setMiss] = useState(false);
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

  // Typed suburb: matched on this device against a built-in list, so nothing is sent anywhere.
  const pick = (value: string) => {
    const q = value.trim().toLowerCase();
    if (!q) return;
    const hit = SUBURBS.find((x) => x[0].toLowerCase() === q) || SUBURBS.find((x) => x[0].toLowerCase().startsWith(q));
    if (hit) { setHere({ lat: hit[1], lng: hit[2], label: hit[0] }); setTyped(hit[0]); setMiss(false); setState("idle"); }
    else setMiss(true);
  };

  const order = (xs: Court[]) =>
    here ? [...xs].map((c) => ({ c, d: km(here.lat, here.lng, c.lat, c.lng) })).sort((a, b) => a.d - b.d) : xs.map((c) => ({ c, d: null as number | null }));

  const row = ({ c, d }: { c: Court; d: number | null }) => (
    <a className="row" key={c.id} href={`/venue/${c.id}`}>
      <div>
        <strong>{c.name}</strong>
        <span>{c.place}{d !== null ? ` · ${d < 10 ? d.toFixed(1) : Math.round(d)} km` : ""}{c.note ? ` · for ${c.note}` : ""}</span>
      </div>
      {c.price ? <div className="price">{money(c.price)}</div> : <div className="pill">View</div>}
    </a>
  );

  return (
    <div className="home">
      <div className="side">
      {children}
      <form className="where" onSubmit={(e) => { e.preventDefault(); pick(typed); }}>
        <label htmlFor="suburb">Where are you?</label>
        <div className="wherebox">
          <input id="suburb" list="suburbs" value={typed} placeholder="Type your suburb" autoComplete="off" enterKeyHint="search"
            onChange={(e) => { setTyped(e.target.value); setMiss(false); if (SUBURBS.some((x) => x[0] === e.target.value)) pick(e.target.value); }} />
          <button type="submit">Go</button>
        </div>
        <datalist id="suburbs">{SUBURBS.map((x) => <option key={x[0]} value={x[0]} />)}</datalist>
      </form>
      <button className="uselocation" onClick={locate} disabled={state === "asking"}>
        {state === "asking" ? "Finding you…" : "or use my location"}
      </button>
      <div role="status">
        {miss && <p className="note">We don't know that suburb yet. Try one nearby.</p>}
        {state === "denied" && <p className="note">Location is off for this site, so type your suburb above.</p>}
        {state === "unsupported" && <p className="note">This browser can't share your location, so type your suburb above.</p>}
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
          <CourtMap mapKey={mapKey} courts={[...priced, ...listed]} here={here} onFail={() => { setMapDown(true); setView("list"); }} />
        )}
        <div className={view === "map" ? "under" : undefined}>
        <div className="list">{order(priced).map(row)}</div>
        <div className="sec eyebrow">More venues, price not published</div>
        <div className="list" style={{ marginTop: 12 }}>{order(listed).map(row)}</div>
        </div>
      </div>
    </div>
  );
}
