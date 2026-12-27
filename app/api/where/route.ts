// Turns what a player typed (a street address, a suburb, a postcode, a landmark) into a point on the map.
// Runs on the server so the Geocoding key never reaches the browser. Nothing is stored.
export async function POST(request: Request) {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return Response.json({ error: "off" }, { status: 503 });
  let q = "", placeId = "", token = "";
  try {
    const body = await request.json();
    q = String(body.q ?? "").trim().slice(0, 120);
    placeId = String(body.placeId ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 300);
    token = String(body.token ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 36);
  } catch { /* empty body */ }

  // A suggestion the player picked: fetch that exact place. This also closes the suggestion session with Google.
  if (placeId) {
    try {
      const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}${token ? `?sessionToken=${token}` : ""}`, {
        cache: "no-store",
        headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "location,formattedAddress" },
      });
      const place = res.ok ? await res.json() : null;
      if (place?.location) {
        const label = String(place.formattedAddress ?? q).replace(/, Australia$/, "").replace(/ VIC( \d{4})?$/, "");
        return Response.json({ lat: place.location.latitude, lng: place.location.longitude, label });
      }
    } catch { /* fall through to the typed text */ }
  }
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
