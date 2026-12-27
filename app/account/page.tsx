import type { Metadata } from "next";
import Account from "./account";

export const metadata: Metadata = { title: "Your account | Enkort" };

export default function AccountPage() {
  return (
    <div className="auth">
      <div className="eyebrow brass">Your account</div>
      <Account />
    </div>
  );
}
