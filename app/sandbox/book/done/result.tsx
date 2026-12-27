"use client";

import { useEffect, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";

export default function Result() {
  const [message, setMessage] = useState("One moment.");

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    const secret = new URLSearchParams(window.location.search).get("payment_intent_client_secret");
    if (!key || !secret) return setMessage("No payment to show.");
    loadStripe(key)
      .then((stripe) => stripe?.retrievePaymentIntent(secret))
      .then((r) => {
        const status = r?.paymentIntent?.status;
        setMessage(status === "succeeded" ? "Paid. The venue's share has been sent to its Stripe balance." : status === "processing" ? "The payment is processing." : "The payment did not go through.");
      })
      .catch(() => setMessage("Could not check the payment."));
  }, []);

  return <p className="lede lead">{message}</p>;
}
