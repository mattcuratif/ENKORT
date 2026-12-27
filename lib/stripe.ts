import Stripe from "stripe";

let client: Stripe | null = null;

// Sandbox only. ENKORT is not live on Stripe yet, so a live key is refused here rather than trusted.
// Going live is a deliberate change to this file, not something an environment variable can do by accident.
export function stripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  if (!key.startsWith("sk_test_") && !key.startsWith("rk_test_")) throw new Error("Only Stripe sandbox keys are accepted");
  client = new Stripe(key, { apiVersion: "2026-12-16.endive" });
  return client;
}

// ENKORT's cut of each booking, in basis points. 1000 = 10%.
export function feeBps(): number {
  const n = Number(process.env.ENKORT_FEE_BPS ?? 1000);
  if (!Number.isInteger(n) || n < 0 || n > 5000) throw new Error("ENKORT_FEE_BPS must be a whole number from 0 to 5000");
  return n;
}

export const fail = (message: string, status = 400) => Response.json({ error: message }, { status });
