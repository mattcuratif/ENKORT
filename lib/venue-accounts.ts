import venues from "@/data/venues.json";
import { stripe } from "./stripe";

export type Venue = (typeof venues)[number];
export const findVenue = (id: unknown): Venue | undefined => (typeof id === "string" ? venues.find((v) => v.id === id) : undefined);

// There is no ENKORT database yet, so Stripe holds the link between a venue and its connected account:
// each connected account carries the ENKORT venue id in its metadata. The account id never comes from the browser.
const KEY = "enkort_venue";

export async function accountIdFor(venueId: string): Promise<string | null> {
  for await (const account of stripe().v2.core.accounts.list({ applied_configurations: ["recipient"], limit: 100 })) {
    if (account.metadata?.[KEY] === venueId) return account.id;
  }
  return null;
}

export async function createAccountFor(venue: Venue, email: string): Promise<string> {
  const account = await stripe().v2.core.accounts.create(
    {
      display_name: venue.name,
      contact_email: email,
      dashboard: "express",
      defaults: { responsibilities: { fees_collector: "application", losses_collector: "application" } },
      identity: { country: "AU" },
      configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } } },
      metadata: { [KEY]: venue.id },
    },
    { idempotencyKey: `enkort-venue-account-${venue.id}` },
  );
  return account.id;
}

// A venue can be paid once Stripe marks its transfers capability active. Nothing else counts as ready.
export async function transfersStatus(accountId: string): Promise<string> {
  const account = await stripe().v2.core.accounts.retrieve(accountId, { include: ["configuration.recipient"] });
  return account.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status ?? "pending";
}
