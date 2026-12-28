import type { Metadata } from "next";
import venues from "@/data/venues.json";
import Account from "./account";

export const metadata: Metadata = { title: "Your account | Enkort" };

export default function AccountPage() {
  return (
    <div className="auth">
      <div className="eyebrow brass">Your account</div>
      <Account venues={venues.filter((v) => v.hire !== "free").map((v) => ({ id: v.id, label: `${v.name}, ${v.suburb}` })).sort((a, b) => a.label.localeCompare(b.label))} />
    </div>
  );
}
