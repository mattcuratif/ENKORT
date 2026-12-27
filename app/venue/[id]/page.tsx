import type { Metadata } from "next";
import { notFound } from "next/navigation";
import venues from "@/data/venues.json";

const money = (n: number) => "A$" + (n % 1 ? n.toFixed(2) : n);
const find = (id: string) => venues.find((v) => v.id === id);
// The test booking button only shows where Stripe sandbox keys are set. The live site has none, so it never shows there.
const sandbox = (process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "").startsWith("pk_test_");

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
      {sandbox && v.price ? (
        <>
          <a className="cta" style={{ marginTop: 22 }} href={`/sandbox/book?v=${v.id}`}>Book this court (test)</a>
          <p className="lede vnote">Sandbox. Test cards only, no real money moves.</p>
        </>
      ) : (
        <p className="lede vnote">Booking on Enkort opens soon. You will book and pay here, in one tap.</p>
      )}
      </div>
      <div className="results">
      {v.price && (
        <div className="kv"><span>Court, one hour{v.priceNote ? `, ${v.priceNote}` : ""}</span><strong>{money(v.price)}</strong></div>
      )}
      {v.info && <div className="kv"><span>At this venue</span><span>{v.info}</span></div>}
      {v.extras.map((e) => (
        <div className="kv" key={e.name}><span>{e.name}</span><strong>{money(e.price)}</strong></div>
      ))}
      <div className="kv"><span>Suburb</span><span>{v.suburb}</span></div>
      {v.also.length > 0 && (
        <>
          <div className="sec eyebrow">Also at this venue</div>
          <p className="lede" style={{ marginTop: 10 }}>{v.also.join(" · ")}. The venue does not publish prices for these.</p>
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
