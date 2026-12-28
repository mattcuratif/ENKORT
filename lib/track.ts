// Records what players do, for Google Analytics and the Meta Pixel. Does nothing where neither is switched on.
// Events: search (a location given), view_item (a venue page), begin_checkout, purchase, sign_up.
type Params = { venue?: string; value?: number; id?: string };

type W = Window & { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void };

const META: Record<string, string> = { search: "Search", view_item: "ViewContent", begin_checkout: "InitiateCheckout", purchase: "Purchase", sign_up: "CompleteRegistration" };

export function track(event: keyof typeof META, p: Params = {}) {
  if (typeof window === "undefined") return;
  const w = window as W;
  try {
    const item = p.venue ? [{ item_id: p.venue, item_name: p.venue }] : undefined;
    w.gtag?.("event", event, { currency: "AUD", value: p.value, transaction_id: p.id, items: item });
    w.fbq?.("track", META[event], { currency: "AUD", value: p.value, content_ids: p.venue ? [p.venue] : undefined, content_type: p.venue ? "product" : undefined }, p.id ? { eventID: p.id } : undefined);
  } catch {}
}
