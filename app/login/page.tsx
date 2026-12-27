import type { Metadata } from "next";
import LoginForm from "./form";

export const metadata: Metadata = {
  title: "Sign in | Enkort",
  description: "Sign in to Enkort to book courts and see your bookings.",
};

export default function Login() {
  return (
    <div className="auth">
      <div className="eyebrow brass">Players</div>
      <h1 className="title">Get on court.</h1>
      <LoginForm />
    </div>
  );
}
