"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/track";

type Outcome = { status: string; payment: string; venue: string; when: string; amount: number; booked?: boolean; court?: string | null; access?: { code: string | null; notes: string | null } | null };

export default function Result() {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [message, setMessage] = useState("One moment.");

  // Stripe sends the player back here with the payment's id and client secret in the address. The server checks them with Stripe.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const paymentIntent = query.get("payment_intent");
    const clientSecret = query.get("payment_intent_client_secret");
    if (!paymentIntent || !clientSecret) return setMessage("No payment to show.");
    fetch("/api/bookings/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentIntent, clientSecret }) })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setOutcome(body as Outcome);
        // Counted once per payment, however often this page is reloaded.
        try {
          const seen = `enkort_tracked_${paymentIntent}`;
          if (body.status === "paid" && !sessionStorage.getItem(seen)) {
            sessionStorage.setItem(seen, "1");
            track("purchase", { venue: body.venue, value: Number(body.amount) / 100, id: paymentIntent });
          }
        } catch {}
      })
      .catch((e) => setMessage(e instanceof Error && e.message ? e.message : "Could not check the payment."));
  }, []);

  if (!outcome) return <p className="lede lead">{message}</p>;

  const paid = outcome.status === "paid";
  const processing = !paid && outcome.payment === "processing";
  return (
    <>
      <h1 className="title">{paid ? "Paid." : processing ? "Processing." : "Not paid."}</h1>
      <div className="results" style={{ marginTop: 22, maxWidth: 520 }}>
        <div className="kv"><span>{outcome.venue}, court, one hour, with booking fee</span><strong>{"A$" + (outcome.amount / 100).toFixed(2)}</strong></div>
        <div className="kv"><span>When</span><span>{outcome.when}</span></div>
        {outcome.court && <div className="kv"><span>Court</span><span>{outcome.court}</span></div>}
        {outcome.access?.code && <div className="kv"><span>Gate code</span><strong>{outcome.access.code}</strong></div>}
      </div>
      <p className="lede" style={{ marginTop: 22 }}>
        {paid && outcome.booked
          ? "Your court is booked. Nothing more to do: turn up and play."
          : paid
          ? "Enkort now confirms the court with the venue. If the venue cannot take this time, you are refunded in full."
          : processing
            ? "Your payment is still going through. Your account page shows the booking once it is paid."
            : "The payment did not go through and you have not been charged. Go back to the venue to try again."}
      </p>
      {outcome.access?.notes && <p className="note" style={{ whiteSpace: "pre-line", maxWidth: 520 }}><strong>Getting in.</strong> {outcome.access.notes}</p>}
      <a className="more" href="/account">Your bookings</a>
    </>
  );
}
