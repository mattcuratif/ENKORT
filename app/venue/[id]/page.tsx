import type { Metadata } from "next";
import { notFound } from "next/navigation";
import venues from "@/data/venues.json";

const money = (n: number) => "A$" + (n % 1 ? n.toFixed(2) : n);
const find = (id: string) => venues.find((v) => v.id === id);

export async function generateStaticParams() {
  return venues.map((v) => ({ id: v.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const v = find((await params).id);
  if (!v) return {};
  return {
    title: `${v.name}, ${v.suburb}: tennis court hire | Onkort`,
    description: `Tennis court hire at ${v.name} in ${v.suburb}, Melbourne.${v.price ? ` From ${money(v.price)} an hour.` : ""}`,
  };
}

export default async function Venue({ params }: { params: Promise<{ id: string }> }) {
  const v = find((await params).id);
  if (!v) notFound();
  return (
    <>
      <a href="/">Back to courts</a>
      <div className="eyebrow" style={{ marginTop: 24 }}>{v.area || v.suburb}</div>
      <h1>{v.name}</h1>
      {v.price && (
        <div className="kv"><span>Court, one hour{v.priceNote ? `, ${v.priceNote}` : ""}</span><strong>{money(v.price)}</strong></div>
      )}
      {v.info && <div className="kv"><span>At this venue</span><span>{v.info}</span></div>}
      {v.extras.map((e) => (
        <div className="kv" key={e.name}><span>{e.name}</span><strong>{money(e.price)}</strong></div>
      ))}
      <div className="kv"><span>Suburb</span><span>{v.suburb}</span></div>
      {v.bookingUrl ? (
        <a className="cta" href={v.bookingUrl} target="_blank" rel="noopener">Book at the venue</a>
      ) : (
        <p className="lede" style={{ marginTop: 20 }}>We are still adding this venue's booking link.</p>
      )}
      <div className="sec eyebrow"><span>Run this venue?</span></div>
      <p className="lede">Venues will be able to claim their page to set prices, hours and offers. Claiming opens soon.</p>
    </>
  );
}
