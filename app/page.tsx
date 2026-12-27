import venues from "@/data/venues.json";
import Courts, { type Court } from "./courts";
import { venuePins } from "@/lib/geo";

const money = (n: number) => "A$" + (n % 1 ? n.toFixed(2) : n);

export default async function Home() {
  // Venues listed with Tennis Australia come with their own street-level position. Only the rest are looked up with Google.
  const loose = venues.filter((v) => !v.exact);
  const pins = await venuePins(loose.map((v) => ({ id: v.id, name: v.name, suburb: v.suburb, lat: v.lat, lng: v.lng })));
  const exact = Object.keys(pins).length === loose.length;
  const priced = venues.filter((v) => v.price).sort((a, b) => a.suburb.localeCompare(b.suburb));
  const listed = venues.filter((v) => !v.price).sort((a, b) => a.suburb.localeCompare(b.suburb));
  const slim = (v: (typeof venues)[number]): Court => ({ id: v.id, name: v.name, place: v.area || v.suburb, note: v.priceNote, price: v.price, from: v.from, lat: pins[v.id]?.lat ?? v.lat, lng: pins[v.id]?.lng ?? v.lng });
  return (
    <>
    <Courts priced={priced.map(slim)} listed={listed.map(slim)} mapKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY} exact={exact}>
      <div className="eyebrow brass">{venues.length} venues · Melbourne</div>
      <h1 className="hero">Find a court.</h1>
      <p className="lede">Every court you can hire across Melbourne, with the price for an hour.</p>
    </Courts>
    <section className="story">
      <div className="eyebrow brass">Booking opens soon. This is how it will work.</div>
      <div className="pillars">
        <div><h2>Find it.</h2><p>Every court you can hire, with its price, nearest to you first. No club logins, no hunting through ten sites.</p></div>
        <div><h2>Book it.</h2><p>One booking and one payment, here on Enkort. Play there before and it is one tap to play there again.</p></div>
        <div><h2>Play, more.</h2><p>Lights, coaching, racquets, a ball machine. Whatever the venue offers goes in the same booking as the court.</p></div>
      </div>
      <a className="more" href="/about">About Enkort</a>
    </section>
    </>
  );
}
