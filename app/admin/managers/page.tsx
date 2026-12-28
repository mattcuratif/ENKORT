import type { Metadata } from "next";
import venues from "@/data/venues.json";
import Form from "./form";

export const metadata: Metadata = { title: "Venue managers | Enkort", robots: { index: false } };

export default function AdminManagers() {
  return (
    <div className="about">
      <div className="eyebrow brass">Enkort staff</div>
      <h1 className="title">Give a venue its manager.</h1>
      <p className="lede">Links a venue to the ENKORT login that will run it: courts, hours, prices, block-outs and bookings. The person needs an ENKORT account first.</p>
      <Form venues={venues.map((v) => ({ id: v.id, name: `${v.name}, ${v.suburb}` })).sort((a, b) => a.name.localeCompare(b.name))} />
    </div>
  );
}
