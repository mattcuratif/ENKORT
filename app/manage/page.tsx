import type { Metadata } from "next";
import Manage from "./manage";

export const metadata: Metadata = { title: "Your venue | Enkort", robots: { index: false } };

export default function ManagePage() {
  return (
    <div className="about">
      <div className="eyebrow brass">Your venue</div>
      <Manage />
    </div>
  );
}
