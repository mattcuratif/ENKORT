import { sayWhen } from "./when";

// Booking emails go out through Resend. With no key configured nothing is sent and the booking is unaffected.
const FROM = process.env.ENKORT_MAIL_FROM || "ENKORT <info@enkort.com>";
const SITE = "https://enkort.com";

const money = (cents: number) => "A$" + (cents / 100).toFixed(2);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export type PaidBooking = { id: string; venue: string; startsAt: string; amountCents: number };

// Tells the player their booking is paid. Never throws: a failed email must not undo or re-run a recorded payment.
export async function sendBookingPaid(to: string, booking: PaidBooking): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn("booking-email", "RESEND_API_KEY is not set, no email sent", booking.id);
    return;
  }
  const when = sayWhen(booking.startsAt);
  const ref = booking.id.slice(0, 8).toUpperCase();
  const note = "Enkort now confirms the court with the venue. If the venue cannot take this time, you are refunded in full.";
  const text = [
    "Get on court.",
    "",
    `${booking.venue}, court, one hour`,
    when,
    `Paid: ${money(booking.amountCents)}`,
    `Booking reference: ${ref}`,
    "",
    note,
    "",
    `Your bookings: ${SITE}/account`,
    "",
    "ENKORT",
    "Play, more.",
  ].join("\n");
  const row = (k: string, v: string) => `<tr><td style="padding:10px 0;border-bottom:1px solid #D9D2C0;color:#5B6B63;font-size:14px">${k}</td><td style="padding:10px 0;border-bottom:1px solid #D9D2C0;text-align:right;font-size:16px;font-weight:600">${esc(v)}</td></tr>`;
  const html = `<div style="background:#F4F0E6;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#0A2C21">
<div style="max-width:520px;margin:0 auto">
<div style="font-size:22px;font-weight:800;letter-spacing:.18em">ENKORT</div>
<div style="font-size:11px;letter-spacing:.14em;color:#9A7B3F;margin-top:4px">GET ON COURT.</div>
<div style="border-top:1px solid #C9A96A;border-bottom:1px solid #C9A96A;height:3px;margin:18px 0 26px"></div>
<div style="font-size:30px;font-weight:800;line-height:1.1">Paid.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;border-collapse:collapse">
${row("Venue", booking.venue)}${row("When", when)}${row("Court, one hour", money(booking.amountCents))}${row("Booking reference", ref)}
</table>
<p style="font-size:15px;line-height:1.5;margin:24px 0">${note}</p>
<a href="${SITE}/account" style="display:inline-block;background:#C9A96A;color:#0A2C21;font-weight:800;text-decoration:none;border-radius:12px;padding:14px 22px">Your bookings</a>
<div style="margin-top:36px;font-size:11px;letter-spacing:.14em;color:#9A7B3F">PLAY, MORE.</div>
</div></div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [to], subject: `Paid: ${booking.venue}, ${when}`, text, html }),
    });
    if (!res.ok) console.error("booking-email", res.status, await res.text());
  } catch (e) {
    console.error("booking-email", e);
  }
}
