import venues from "@/data/venues.json";

const money = (n: number) => "A$" + (n % 1 ? n.toFixed(2) : n);

export default function Home() {
  const priced = venues.filter((v) => v.price).sort((a, b) => a.suburb.localeCompare(b.suburb));
  const listed = venues.filter((v) => !v.price).sort((a, b) => a.suburb.localeCompare(b.suburb));
  const row = (v: (typeof venues)[number]) => (
    <a className="row" key={v.id} href={`/venue/${v.id}`}>
      <div>
        <strong>{v.name}</strong>
        <span>{v.area || v.suburb}{v.priceNote ? " · for " + v.priceNote : ""}</span>
      </div>
      {v.price ? <div className="price">{money(v.price)}</div> : <div className="pill">View</div>}
    </a>
  );
  return (
    <>
      <div className="eyebrow brass">{venues.length} venues · Melbourne</div>
      <h1 className="hero">Find a court.</h1>
      <p className="lede">Every court you can hire in inner Melbourne, with the price for an hour.</p>
      <div className="list">{priced.map(row)}</div>
      <div className="sec eyebrow">More venues, price not published</div>
      <div className="list" style={{ marginTop: 12 }}>{listed.map(row)}</div>
    </>
  );
}
