import type { Metadata } from "next";
import Onboarding from "./onboarding";

export const metadata: Metadata = { title: "Set up payments | Enkort", robots: { index: false } };

export default function Onboard() {
  return (
    <div className="about">
      <div className="eyebrow brass">For venues</div>
      <h1 className="title">Get paid for your bookings.</h1>
      <Onboarding />
    </div>
  );
}
