import { sandboxRun } from "@/lib/connectors/mindbody";
import { isAdmin } from "@/lib/links";
import { fail } from "@/lib/stripe";

// ENKORT staff only. Runs the Mindbody connector against Mindbody's shared sandbox site and reports each step.
export async function POST(request: Request) {
  if (!isAdmin(request)) return fail("Not authorised", 401);
  try {
    return Response.json({ steps: await sandboxRun() });
  } catch (e) {
    console.error("mindbody-check", e);
    return fail("The check could not run", 500);
  }
}
