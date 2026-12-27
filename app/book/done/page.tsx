import type { Metadata } from "next";
import Result from "./result";

export const metadata: Metadata = { title: "Your booking | Enkort", robots: { index: false } };

export default function Done() {
  return (
    <div className="about">
      <div className="eyebrow brass">Your booking</div>
      <Result />
    </div>
  );
}
