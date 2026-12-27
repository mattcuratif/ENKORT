import type { Metadata } from "next";
import Result from "./result";

export const metadata: Metadata = { title: "Test booking | Enkort", robots: { index: false } };

export default function Done() {
  return (
    <div className="about">
      <div className="eyebrow brass">Sandbox · test cards only</div>
      <h1 className="title">Test booking.</h1>
      <Result />
    </div>
  );
}
