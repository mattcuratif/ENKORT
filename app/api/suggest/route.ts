// Address suggestions while a player types, from Google Places Autocomplete (New).
// Runs on the server so the key never reaches the browser. Nothing is stored.
export async function POST(request: Request) {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return Response.json({ error: "off" }, { status: 503 });
  let q = "", token = "";
  try {
    const body = await request.json();
    q = String(body.q ?? "").trim().slice(0, 120);
    token = String(body.token ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 36);
  } catch { /* empty body */ }
  if (q.length < 3) return Response.json({ suggestions: [] });

  try {
    const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
      method: "POST",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat",
      },
      body: JSON.stringify({
        input: q,
        includedRegionCodes: ["au"],
        // Prefer Victoria, where the venues are. Addresses elsewhere in Australia still come up.
        locationBias: { rectangle: { low: { latitude: -39.2, longitude: 140.9 }, high: { latitude: -34.0, longitude: 150.0 } } },
        ...(token ? { sessionToken: token } : {}),
      }),
    });
    if (!res.ok) return Response.json({ error: "down" }, { status: 502 });
    const data = await res.json();
    type P = { placePrediction?: { placeId?: string; text?: { text?: string }; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } } } };
    const suggestions = ((data.suggestions ?? []) as P[])
      .map((s) => s.placePrediction)
      .filter((p) => p?.placeId)
      .slice(0, 5)
      .map((p) => ({
        id: p!.placeId,
        main: p!.structuredFormat?.mainText?.text ?? p!.text?.text ?? "",
        sub: (p!.structuredFormat?.secondaryText?.text ?? "").replace(/, Australia$/, ""),
      }));
    return Response.json({ suggestions });
  } catch {
    return Response.json({ error: "down" }, { status: 502 });
  }
}
