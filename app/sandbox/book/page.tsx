import type { Metadata } from "next";
import Checkout from "./checkout";

export const metadata: Metadata = { title: "Test booking | Enkort", robots: { index: false } };

export default function SandboxBook() {
  return (
    <div className="about">
      <div className="eyebrow brass">Sandbox · test cards only</div>
      <h1 className="title">Test booking.</h1>
      <Checkout />
    </div>
  );
}
