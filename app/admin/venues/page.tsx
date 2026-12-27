import type { Metadata } from "next";
import venues from "@/data/venues.json";
import Form from "./form";

export const metadata: Metadata = { title: "Venue payments | Enkort", robots: { index: false } };

export default function AdminVenues() {
  return (
    <div className="about">
      <div className="eyebrow brass">Enkort staff</div>
      <h1 className="title">Set a venue up for payments.</h1>
      <p className="lede">Creates the venue's Stripe account and gives you the onboarding link to send them. Run it again for the same venue to get the link and its status.</p>
      <Form venues={venues.map((v) => ({ id: v.id, name: `${v.name}, ${v.suburb}` })).sort((a, b) => a.name.localeCompare(b.name))} />
    </div>
  );
}
