import type { Metadata } from "next";
import { notFound } from "next/navigation";
import venues from "@/data/venues.json";
import Book from "./book";

const money = (n: number) => "A$" + (n % 1 ? n.toFixed(2) : n);
const find = (id: string) => venues.find((v) => v.id === id);

export async function generateStaticParams() {
  return venues.map((v) => ({ id: v.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const v = find((await params).id);
  if (!v) return {};
  return {
    title: `${v.name}, ${v.suburb}: tennis court hire | Enkort`,
    description: `Tennis court hire at ${v.name} in ${v.suburb}, Melbourne.${v.price ? ` From ${money(v.price)} an hour.` : ""}`,
  };
}

export default async function Venue({ params }: { params: Promise<{ id: string }> }) {
  const v = find((await params).id);
  if (!v) notFound();
  return (
    <div className="venue">
      <div className="side">
      <a className="back" href="/">Back to courts</a>
      <div className="eyebrow brass" style={{ marginTop: 22 }}>{v.area || v.suburb}</div>
      <h1 className="title">{v.name}</h1>
      {v.blurb && <p className="lede blurb">{v.blurb}</p>}
      {v.price || v.ta ? <Book venueId={v.id} price={v.price ?? null} live={Boolean(v.ta)} /> : <p className="lede vnote">{v.hire === "free" ? "These are free public courts. There is nothing to book or pay for: first in, first served." : v.hire === "unconfirmed" ? (v.source === "register" ? "These courts are on the Victorian Government's sport facilities list. We have not yet confirmed how they are hired, so they cannot be booked on Enkort yet." : "We have not yet confirmed that this club hires courts to the public, so it cannot be booked on Enkort yet.") : "This venue does not publish a price, so it cannot be booked on Enkort yet."}</p>}
      </div>
      <div className="results">
      {v.price && (
        <div className="kv"><span>Court, one hour{v.priceNote ? `, ${v.priceNote}` : ""}{v.from && !v.priceMax ? ", from" : ""}</span><strong>{money(v.price)}{v.from && v.priceMax ? ` to ${money(v.priceMax)}` : ""}</strong></div>
      )}
      {v.info && <div className="kv"><span>{v.info.startsWith("Bookings from") ? "Hours" : "At this venue"}</span><span>{v.info}</span></div>}
      {v.extras.map((e) => (
        <div className="kv" key={e.name}><span>{e.name}</span><strong>{money(e.price)}</strong></div>
      ))}
      {v.address && <div className="kv"><span>Address</span><span>{v.address}</span></div>}
      <div className="kv"><span>Suburb</span><span>{v.suburb}</span></div>
      {v.facilities.length > 0 && <div className="kv"><span>At the venue</span><span>{v.facilities.join(" · ")}</span></div>}
      {v.also.length > 0 && (
        <>
          <div className="sec eyebrow">Also at this venue</div>
          <p className="lede" style={{ marginTop: 10 }}>{v.also.join(" · ")}. Enkort does not have prices for these yet.</p>
        </>
      )}
      <div className="claim">
        <div className="eyebrow brass">Run this venue?</div>
        <p className="lede">This page was put together from public sources. Claim it to write your own description and set your prices, hours and offers.</p>
        <a className="cta" href={`mailto:info@enkort.com?subject=${encodeURIComponent("Claim " + v.name)}&body=${encodeURIComponent("Your name:\nYour role at the venue:\nBest phone number:\n")}`}>Claim this page</a>
        <a className="more" href="/claim">How claiming works</a>
      </div>
      </div>
    </div>
  );
}
