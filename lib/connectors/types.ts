import type { FreeHour } from "../ta";

// A connector books courts in a venue's own system on the player's behalf.
// Every platform ENKORT layers over (Mindbody, Perfect Gym, Clubspark, TennisBiz) is one of these, so the booking flow never cares which.

export type Platform = "mindbody" | "perfectgym" | "clubspark" | "tennisbiz";

// A venue's link to its system, from the venue_connections table. config holds that platform's own ids.
export type Connection = { venueId: string; platform: Platform; config: Record<string, unknown> };

export type Person = { id: string; email: string; name: string | null; phone: string | null };

export type Placed = { ref: string; court: string | null };

export interface Connector {
  platform: Platform;
  // Whether ENKORT holds what it needs (keys and the like) to use this platform at all.
  ready(): boolean;
  // The free hours at the venue on a Melbourne date, with the price of each.
  freeHours(c: Connection, date: string): Promise<FreeHour[]>;
  // Finds the player's account in the venue's system, or makes one. Returns that system's id for them.
  account(c: Connection, who: Person): Promise<string>;
  // Books one hour for the player. With dryRun the venue's system checks the booking and saves nothing.
  book(c: Connection, accountId: string, date: string, time: string, note: string, dryRun: boolean): Promise<Placed>;
  cancel(c: Connection, ref: string): Promise<void>;
}
