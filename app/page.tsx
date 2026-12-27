import venues from "@/data/venues.json";
import Courts, { type Court } from "./courts";

const money = (n: number) => "A$" + (n % 1 ? n.toFixed(2) : n);

export default function Home() {
  const priced = venues.filter((v) => v.price).sort((a, b) => a.suburb.localeCompare(b.suburb));
  const listed = venues.filter((v) => !v.price).sort((a, b) => a.suburb.localeCompare(b.suburb));
  const slim = (v: (typeof venues)[number]): Court => ({ id: v.id, name: v.name, place: v.area || v.suburb, note: v.priceNote, price: v.price, lat: v.lat, lng: v.lng });
  return (
    <>
    <Courts priced={priced.map(slim)} listed={listed.map(slim)}>
      <div className="eyebrow brass">{venues.length} venues · Melbourne</div>
      <h1 className="hero">Find a court.</h1>
      <p className="lede">Every court you can hire in inner Melbourne, with the price for an hour.</p>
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
