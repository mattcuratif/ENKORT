// ENKORT's booking fee. The player pays it on top of the venue's price, and the venue receives its price in full.
// 10% of the venue's price, never less than A$1.50, worked out in cents. One rule, used by the server and the booking screen alike.
export const FEE_BPS = 1000;
export const FEE_MIN_CENTS = 150;

export function bookingFee(cents: number): number {
  return Math.max(Math.round((cents * FEE_BPS) / 10000), FEE_MIN_CENTS);
}
