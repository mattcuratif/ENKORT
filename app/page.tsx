import venues from "@/data/venues.json";
import Courts, { type Court } from "./courts";

const money = (n: number) => "A$" + (n % 1 ? n.toFixed(2) : n);

export default function Home() {
  const priced = venues.filter((v) => v.price).sort((a, b) => a.suburb.localeCompare(b.suburb));
  const listed = venues.filter((v) => !v.price).sort((a, b) => a.suburb.localeCompare(b.suburb));
  const slim = (v: (typeof venues)[number]): Court => ({ id: v.id, name: v.name, place: v.area || v.suburb, note: v.priceNote, price: v.price, lat: v.lat, lng: v.lng });
  return (
    <>
      <div className="eyebrow brass">{venues.length} venues · Melbourne</div>
      <h1 className="hero">Find a court.</h1>
      <p className="lede">Every court you can hire in inner Melbourne, with the price for an hour.</p>
      <Courts priced={priced.map(slim)} listed={listed.map(slim)} />
    </>
  );
}
