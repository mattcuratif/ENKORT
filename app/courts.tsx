"use client";

import { useEffect, useState } from "react";

export type Court = { id: string; name: string; place: string; note: string | null; price: number | null; lat: number; lng: number };

const money = (n: number) => "A$" + (n % 1 ? n.toFixed(2) : n);

function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * r) / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLng - aLng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export default function Courts({ priced, listed }: { priced: Court[]; listed: Court[] }) {
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [state, setState] = useState<"idle" | "asking" | "denied" | "unsupported">("idle");

  const locate = () => {
    if (!navigator.geolocation) return setState("unsupported");
    setState("asking");
    navigator.geolocation.getCurrentPosition(
      (p) => { setHere({ lat: p.coords.latitude, lng: p.coords.longitude }); setState("idle"); },
      () => setState("denied"),
      { maximumAge: 300000, timeout: 10000 },
    );
  };

  // If the player has already allowed location for this site, sort straight away without asking again.
  useEffect(() => {
    navigator.permissions?.query({ name: "geolocation" }).then((s) => { if (s.state === "granted") locate(); }).catch(() => {});
  }, []);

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
    <>
      {here ? (
        <p className="near on" role="status">Nearest first. Distances are to the centre of each venue's suburb.</p>
      ) : (
        <button className="near" onClick={locate} disabled={state === "asking"}>
          {state === "asking" ? "Finding you…" : "Show courts near me"}
        </button>
      )}
      {state === "denied" && <p className="near on" role="status">Location is off for this site. Turn it on in your browser settings to sort by distance.</p>}
      {state === "unsupported" && <p className="near on" role="status">This browser can't share your location.</p>}
      <div className="list">{order(priced).map(row)}</div>
      <div className="sec eyebrow">More venues, price not published</div>
      <div className="list" style={{ marginTop: 12 }}>{order(listed).map(row)}</div>
    </>
  );
}
