// Turns what a player typed (a street address, a suburb, a postcode, a landmark) into a point on the map.
// Runs on the server so the Geocoding key never reaches the browser. Nothing is stored.
export async function POST(request: Request) {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return Response.json({ error: "off" }, { status: 503 });
  let q = "";
  try { q = String((await request.json()).q ?? "").trim().slice(0, 120); } catch { /* empty body */ }
  if (q.length < 3) return Response.json({ error: "short" }, { status: 400 });

  // Lean towards greater Melbourne, so "12 High St" finds the local one. Anything in Australia is still accepted.
  const url = "https://maps.googleapis.com/maps/api/geocode/json?components=country:AU&bounds=-38.5,144.3|-37.4,145.6&address=" +
    encodeURIComponent(q) + "&key=" + key;
  try {
    const data = await (await fetch(url, { cache: "no-store" })).json();
    const hit = data.results?.[0];
    const at = hit?.geometry?.location;
    // With no match at all, Google returns the country itself. That is not somewhere to measure from.
    if (!at || (hit.types ?? []).includes("country")) return Response.json({ error: "none" }, { status: 404 });
    const label = String(hit.formatted_address ?? q).replace(/, Australia$/, "").replace(/ VIC( \d{4})?$/, "");
    return Response.json({ lat: at.lat, lng: at.lng, label });
  } catch {
    return Response.json({ error: "down" }, { status: 502 });
  }
}
