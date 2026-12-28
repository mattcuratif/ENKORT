import type { Metadata } from "next";
import Form from "./form";

export const metadata: Metadata = { title: "Venue list | Enkort", robots: { index: false } };

export default function AdminSync() {
  return (
    <div className="about">
      <div className="eyebrow brass">Enkort staff</div>
      <h1 className="title">Bring the database up to the venue list.</h1>
      <p className="lede">A venue can only be booked once it is in the database. This adds every venue on the site that the database does not have. It only adds: nothing already there is changed, switched off or deleted.</p>
      <Form />
    </div>
  );
}
