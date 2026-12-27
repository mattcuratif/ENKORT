"use client";

import { useEffect, useState } from "react";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";

const money = (cents: number) => "A$" + (cents / 100).toFixed(2);
type Quote = { clientSecret: string; venue: string; amount: number; fee: number; toVenue: number };

function Pay({ quote }: { quote: Quote }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true); setError("");
    const { error } = await stripe.confirmPayment({ elements, confirmParams: { return_url: `${window.location.origin}/sandbox/book/done` } });
    if (error) { setError(error.message || "The payment did not go through."); setBusy(false); }
  }

  return (
    <form onSubmit={pay}>
      <div className="stripebox"><PaymentElement /></div>
      <button className="cta" type="submit" disabled={!stripe || busy}>{busy ? "Paying…" : `Pay ${money(quote.amount)}`}</button>
      <div role="status">{error && <p className="note">{error}</p>}</div>
    </form>
  );
}

export default function Checkout() {
  const [stripe, setStripe] = useState<Promise<Stripe | null> | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    if (!key || !key.startsWith("pk_test_")) return setError("Sandbox payments are not switched on.");
    const venueId = new URLSearchParams(window.location.search).get("v");
    fetch("/api/bookings/intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ venueId, attempt: crypto.randomUUID() }),
    })
      .then(async (res) => { const data = await res.json(); if (!res.ok) throw new Error(data.error); return data as Quote; })
      .then((q) => { setQuote(q); setStripe(loadStripe(key)); })
      .catch((e) => setError(e.message || "Something went wrong"));
  }, []);

  if (error) return <p className="lede">{error}</p>;
  if (!quote || !stripe) return <p className="lede">One moment.</p>;

  return (
    <>
      <div className="results" style={{ marginBottom: 22 }}>
        <div className="kv"><span>{quote.venue}, court, one hour</span><strong>{money(quote.amount)}</strong></div>
        <div className="kv"><span>Enkort keeps</span><span>{money(quote.fee)}</span></div>
        <div className="kv"><span>Venue receives</span><span>{money(quote.toVenue)}</span></div>
      </div>
      <Elements stripe={stripe} options={{ clientSecret: quote.clientSecret, appearance: { theme: "flat", variables: { colorPrimary: "#0F3D2E", colorText: "#0A2C21", colorBackground: "#F4F0E6", borderRadius: "12px" } } }}>
        <Pay quote={quote} />
      </Elements>
    </>
  );
}
