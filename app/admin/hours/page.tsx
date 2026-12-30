import type { Metadata } from "next";
import Form from "./form";

export const metadata: Metadata = { title: "Court watch | Enkort", robots: { index: false } };

export default function AdminHours() {
  return (
    <div className="about">
      <div className="eyebrow brass">Enkort staff</div>
      <h1 className="title">Court watch.</h1>
      <p className="lede">Every free court hour Enkort can see, read about every half hour. This shows what each venue offered, what went unsold and what it was worth, and how many hours came back after a cancellation.</p>
      <Form />
    </div>
  );
}
