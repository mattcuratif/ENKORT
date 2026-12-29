import Stripe from "stripe";

let client: Stripe | null = null;

const liveKey = (key: string) => key.startsWith("sk_live_") || key.startsWith("rk_live_");
const testKey = (key: string) => key.startsWith("sk_test_") || key.startsWith("rk_test_");

// True when the site is taking real money.
export const liveMode = () => liveKey(process.env.STRIPE_SECRET_KEY ?? "");

// A live key is accepted on the production site only. Previews and local runs stay on the sandbox,
// so a live key pasted into the wrong environment is refused rather than trusted.
export function stripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  if (liveKey(key)) {
    if (process.env.VERCEL_ENV !== "production") throw new Error("A live Stripe key is only accepted on the production site");
  } else if (!testKey(key)) throw new Error("STRIPE_SECRET_KEY is not a Stripe secret key");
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
