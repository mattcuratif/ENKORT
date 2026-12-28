import type { Metadata } from "next";
import Form from "./form";

export const metadata: Metadata = { title: "Mindbody check | Enkort", robots: { index: false } };

export default function AdminMindbody() {
  return (
    <div className="about">
      <div className="eyebrow brass">Enkort staff</div>
      <h1 className="title">Check the Mindbody link.</h1>
      <p className="lede">Runs ENKORT&apos;s Mindbody booking steps against Mindbody&apos;s own test site: sign in, find free hours, find or make a player account, and ask whether a booking would be taken. Nothing is saved and no real venue is touched.</p>
      <Form />
    </div>
  );
}
