"use client";

import { useEffect, useRef, useState } from "react";
import type { Court } from "./courts";

/* eslint-disable @typescript-eslint/no-explicit-any */
let loading: Promise<any> | null = null;

// Google's own async loader, trimmed: adds the script once and resolves when google.maps is ready.
function loadMaps(key: string): Promise<any> {
  const w = window as any;
  if (w.google?.maps?.importLibrary) return Promise.resolve(w.google.maps);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      w.__enkortMaps = () => resolve(w.google.maps);
      w.gm_authFailure = () => reject(new Error("key refused"));
      const s = document.createElement("script");
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=__enkortMaps`;
      s.async = true;
      s.onerror = () => reject(new Error("script blocked"));
      document.head.appendChild(s);
    });
  }
  return loading;
}

// Court green and brass, so the map reads as part of the site.
const STYLE = [
  { elementType: "geometry", stylers: [{ color: "#0F3D2E" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#F4F0E6" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0A2C21" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#1C5A45" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#C9D6CC" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#2A6B54" }] },
  { featureType: "landscape.natural", elementType: "geometry", stylers: [{ color: "#134836" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#17503C", visibility: "on" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0A2C21" }] },
  { featureType: "administrative", elementType: "geometry", stylers: [{ visibility: "off" }] },
];

const money = (n: number) => "A$" + (n % 1 ? n.toFixed(2) : n);

export default function CourtMap({ mapKey, courts, here, onFail }: {
  mapKey: string; courts: Court[]; here: { lat: number; lng: number } | null; onFail: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const maps = await loadMaps(mapKey);
        const [{ Map, InfoWindow }, { Marker }] = await Promise.all([
          maps.importLibrary("maps"), maps.importLibrary("marker"), maps.importLibrary("core"),
        ]);
        if (off || !box.current) return;
        const m = new Map(box.current, {
          center: { lat: -37.8136, lng: 144.9631 }, zoom: 11, styles: STYLE, backgroundColor: "#0F3D2E",
          disableDefaultUI: true, zoomControl: true, gestureHandling: "greedy", clickableIcons: false,
        });
        map.current = m;
        const card = new InfoWindow();
        for (const c of courts) {
          // A venue without a usable position is left off the map instead of dragging the view away.
          if (!Number.isFinite(c.lat) || !Number.isFinite(c.lng) || c.lat > -33.9 || c.lat < -39.3 || c.lng < 140.9 || c.lng > 150.1) continue;
          const pin = new Marker({
            map: m, position: { lat: c.lat, lng: c.lng }, title: c.name,
            icon: { path: maps.SymbolPath.CIRCLE, scale: c.price ? 9 : 6, fillColor: "#C9A96A", fillOpacity: 1, strokeColor: "#0A2C21", strokeWeight: 2 },
          });
          pin.addListener("click", () => {
            const el = document.createElement("a");
            el.className = "mapcard";
            el.href = `/venue/${c.id}`;
            const name = document.createElement("strong"); name.textContent = c.name;
            const line = document.createElement("span");
            line.textContent = c.place + (c.price ? ` · ${money(c.price)} an hour` : "");
            const go = document.createElement("em"); go.textContent = "View venue";
            el.append(name, line, go);
            card.setContent(el);
            card.open({ map: m, anchor: pin });
          });
        }
        // Opens on the player's spot when it is known, otherwise on Melbourne. The venues cover all of Victoria,
        // so fitting every one on screen would open the map too far out to read.
        if (here) { m.setCenter(here); m.setZoom(13); }
        setReady(true);
      } catch {
        if (!off) onFail();
      }
    })();
    return () => { off = true; };
    // The map is built once; later changes to "here" are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When the player says where they are, move the map there.
  useEffect(() => {
    if (ready && here && map.current) { map.current.panTo(here); map.current.setZoom(13); }
  }, [ready, here]);

  return <div className="map" ref={box} role="application" aria-label="Map of courts" />;
}
