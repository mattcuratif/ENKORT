import { cacheLife } from "next/cache";

export type Spot = { id: string; name: string; suburb: string; lat: number; lng: number };
export type Pins = Record<string, { lat: number; lng: number }>;

function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * r) / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLng - aLng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// A result further than this from the venue's suburb centre is treated as the wrong place and ignored.
const MAX_KM_FROM_SUBURB = 4;

async function lookup(spots: Spot[], key: string): Promise<Pins> {
  "use cache";
  cacheLife("weeks");
  const pins: Pins = {};
  for (let i = 0; i < spots.length; i += 10) {
    await Promise.all(spots.slice(i, i + 10).map(async (s) => {
      const url = "https://maps.googleapis.com/maps/api/geocode/json?components=country:AU&address=" +
        encodeURIComponent(`${s.name}, ${s.suburb} VIC, Australia`) + "&key=" + key;
      const res = await fetch(url);
      const data = await res.json();
      // A refused key or missing billing fails every venue: throw so the failure is not cached.
      if (data.status === "REQUEST_DENIED" || data.status === "OVER_QUERY_LIMIT") throw new Error("Geocoding " + data.status);
      const hit = data.results?.[0];
      const at = hit?.geometry?.location;
      // Google answers an unknown venue name with the suburb itself. Those are area results, not places, so they are refused.
      const area = !hit || hit.geometry?.location_type === "APPROXIMATE" ||
        (hit.types ?? []).some((t: string) => ["locality", "sublocality", "postal_code", "political", "route"].includes(t));
      const far = at ? km(s.lat, s.lng, at.lat, at.lng) : null;
      const ok = !!at && !area && far !== null && far <= MAX_KM_FROM_SUBURB;
      if (ok) pins[s.id] = { lat: at.lat, lng: at.lng };
      console.log(`venuePins ${ok ? "OK  " : "MISS"} ${s.id} | ${s.name}, ${s.suburb} | ${hit?.formatted_address ?? data.status} | ${hit?.geometry?.location_type ?? "-"} | ${(hit?.types ?? []).join(",")} | ${far === null ? "-" : far.toFixed(2) + " km"}${hit?.partial_match ? " | partial" : ""}`);
    }));
  }
  return pins;
}

// Street-level positions for venues, from Google Geocoding. data/venues.json only holds suburb centres.
// Returns {} when the server key is missing or Google refuses it, so the site falls back to suburb centres.
export async function venuePins(spots: Spot[]): Promise<Pins> {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return {};
  try {
    return await lookup(spots, key);
  } catch (e) {
    console.error("venuePins:", e instanceof Error ? e.message : e);
    return {};
  }
}
