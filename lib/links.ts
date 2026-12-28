import { createHmac, timingSafeEqual } from "node:crypto";

// A venue's onboarding link carries a signature, so only someone ENKORT sent the link to can open that venue's onboarding.
function secret(): string {
  const s = process.env.ENKORT_LINK_SECRET?.trim();
  if (!s || s.length < 32) throw new Error("ENKORT_LINK_SECRET is not set (32 characters or more)");
  return s;
}

export const sign = (venueId: string) => createHmac("sha256", secret()).update(`onboard:${venueId}`).digest("base64url");

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const verify = (venueId: string, signature: string) => safeEqual(sign(venueId), signature);

export function isAdmin(request: Request): boolean {
  const token = process.env.ENKORT_ADMIN_TOKEN?.trim();
  if (!token || token.length < 32) return false;
  return safeEqual(`Bearer ${token}`, request.headers.get("authorization") ?? "");
}
