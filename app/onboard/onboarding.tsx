"use client";

import { useEffect, useState } from "react";
import { loadConnectAndInitialize, type StripeConnectInstance } from "@stripe/connect-js/pure";
import { ConnectAccountOnboarding, ConnectComponentsProvider, ConnectNotificationBanner } from "@stripe/react-connect-js";

type State = { step: "loading" } | { step: "error"; message: string } | { step: "form"; venue: string; connect: StripeConnectInstance } | { step: "done"; venue: string; status: string };

async function call(extra: object) {
  const q = new URLSearchParams(window.location.search);
  const res = await fetch("/api/connect/account-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ venueId: q.get("v"), k: q.get("k"), ...extra }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data as { venue: string; status: string; clientSecret?: string };
}

export default function Onboarding() {
  const [state, setState] = useState<State>({ step: "loading" });

  useEffect(() => {
    const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    if (!publishableKey) return setState({ step: "error", message: "Payments are not switched on yet." });
    call({ statusOnly: true })
      .then(({ venue }) => {
        const connect = loadConnectAndInitialize({
          publishableKey,
          fetchClientSecret: async () => (await call({})).clientSecret!,
          appearance: { variables: { colorPrimary: "#0F3D2E", colorText: "#0A2C21", colorBackground: "#F4F0E6", buttonPrimaryColorText: "#F4F0E6", borderRadius: "12px" } },
        });
        setState({ step: "form", venue, connect });
      })
      .catch((e) => setState({ step: "error", message: e.message }));
  }, []);

  if (state.step === "loading") return <p className="lede">One moment.</p>;
  if (state.step === "error") return <p className="lede">{state.message}</p>;
  if (state.step === "done")
    return state.status === "active" ? (
      <p className="lede lead">{state.venue} is set up. Bookings made on Enkort will be paid to the bank account you gave.</p>
    ) : (
      <>
        <p className="lede lead">Thanks. Stripe still needs a few details before {state.venue} can be paid.</p>
        <a className="cta" href={window.location.href}>Finish setup</a>
      </>
    );

  return (
    <>
      <p className="lede">{state.venue}. Your business and bank details go to Stripe, our payments provider. Enkort does not see or store your bank account.</p>
      <div className="stripebox">
        <ConnectComponentsProvider connectInstance={state.connect}>
          <ConnectNotificationBanner />
          <ConnectAccountOnboarding
            onExit={() => call({ statusOnly: true }).then(({ venue, status }) => setState({ step: "done", venue, status })).catch(() => setState({ step: "done", venue: state.venue, status: "pending" }))}
          />
        </ConnectComponentsProvider>
      </div>
    </>
  );
}
