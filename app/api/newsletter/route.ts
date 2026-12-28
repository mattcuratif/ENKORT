import { db } from "@/lib/db";
import { fail } from "@/lib/stripe";

// Adds an email address to the ENKORT newsletter list. Signing up twice is fine and changes nothing.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  // The hidden "company" field is left empty by people and filled in by bots, which are told all is well and not saved.
  if (typeof body?.company === "string" && body.company) return Response.json({ ok: true });
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Enter your email address");
  try {
    const { error } = await db().from("newsletter_signups").upsert({ email, source: typeof body?.source === "string" ? body.source.slice(0, 40) : null }, { onConflict: "email", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("newsletter", e);
    return fail("Could not sign you up right now. Try again shortly.", 502);
  }
}
