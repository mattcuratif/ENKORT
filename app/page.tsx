import venues from "@/data/venues.json";

const money = (n: number) => "A$" + (n % 1 ? n.toFixed(2) : n);

export default function Home() {
  const priced = venues.filter((v) => v.price).sort((a, b) => a.suburb.localeCompare(b.suburb));
  const listed = venues.filter((v) => !v.price).sort((a, b) => a.suburb.localeCompare(b.suburb));
  const row = (v: (typeof venues)[number]) => (
    <a className="row" key={v.id} href={`/venue/${v.id}`}>
      <div>
        <strong>{v.name}</strong>
        <span>{v.area || v.suburb}{v.info ? " · " + v.info : ""}</span>
      </div>
      {v.price ? <div className="price">{money(v.price)}</div> : <div className="pill">View</div>}
    </a>
  );
  return (
    <>
      <div className="eyebrow">Melbourne · {venues.length} venues</div>
      <h1>Find a court.</h1>
      <p className="lede">Every court you can hire in inner Melbourne, in one place.</p>
      <div className="sec eyebrow"><span>Price per hour</span><span>{priced.length}</span></div>
      {priced.map(row)}
      <div className="sec eyebrow"><span>More venues</span><span>{listed.length}</span></div>
      {listed.map(row)}
    </>
  );
}
