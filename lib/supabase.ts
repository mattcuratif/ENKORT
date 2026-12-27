import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Browser client. Uses the publishable key only, so every read and write is limited by row level security.
let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  client ??= createClient(url, key, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true } });
  return client;
}

// Sign-in buttons only show for providers switched on in Supabase. Set NEXT_PUBLIC_ENKORT_SSO to e.g. "google,apple".
export const ssoProviders = (process.env.NEXT_PUBLIC_ENKORT_SSO ?? "")
  .split(",")
  .map((p) => p.trim().toLowerCase())
  .filter((p): p is "google" | "apple" => p === "google" || p === "apple");
