import { sayWhen } from "./when";

// Booking emails go out through Resend. With no key configured nothing is sent and the booking is unaffected.
const FROM = process.env.ENKORT_MAIL_FROM || "ENKORT <info@enkort.com>";
const SITE = "https://enkort.com";

const money = (cents: number) => "A$" + (cents / 100).toFixed(2);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// court and booked are set for a venue that takes its bookings on ENKORT: the court held, and that the booking needs no further confirmation.
export type PaidBooking = { id: string; venue: string; startsAt: string; amountCents: number; court?: string | null; booked?: boolean; access?: Access | null };
// What the venue has told ENKORT about getting in. Only ever sent to a player who has paid.
export type Access = { code: string | null; notes: string | null };

// Tells the player their booking is paid. Never throws: a failed email must not undo or re-run a recorded payment.
export async function sendBookingPaid(to: string, booking: PaidBooking): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn("booking-email", "RESEND_API_KEY is not set, no email sent", booking.id);
    return;
  }
  const when = sayWhen(booking.startsAt);
  const ref = booking.id.slice(0, 8).toUpperCase();
  const note = booking.booked
    ? "Your court is booked. Nothing more to do: turn up and play."
    : "Enkort now confirms the court with the venue. If the venue cannot take this time, you are refunded in full.";
  const place = booking.court ? `${booking.venue}, ${booking.court}` : booking.venue;
  const text = [
    "CONGRATULATIONS. You're ENKORT.",
    "",
    `${place}, one hour`,
    when,
    `Paid: ${money(booking.amountCents)}`,
    `Booking reference: ${ref}`,
    ...(booking.access?.code ? [`Gate code: ${booking.access.code}`] : []),
    ...(booking.access?.notes ? ["", booking.access.notes] : []),
    "",
    note,
    "",
    `Your bookings: ${SITE}/account`,
    "",
    "ENKORT",
    "Get on court.",
    "Play, more.",
  ].join("\n");
  const row = (k: string, v: string) => `<tr><td style="padding:12px 0;border-bottom:1px solid #2A5A47;color:#C9D6CC;font-size:13px;letter-spacing:.04em">${k}</td><td style="padding:12px 0;border-bottom:1px solid #2A5A47;text-align:right;font-size:16px;font-weight:700;color:#F4F0E6">${esc(v)}</td></tr>`;
  const html = `<div style="margin:0;padding:32px 16px;background:#0A2C21;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#0F3D2E;border-radius:16px">
<tr><td style="padding:32px 32px 0">
<div style="font-size:26px;font-weight:800;letter-spacing:1px;color:#F4F0E6">ENKORT</div>
<div style="margin-top:6px;font-size:11px;font-weight:700;letter-spacing:2px;color:#C9A96A">GET ON COURT.</div>
<div style="margin-top:16px;border-top:1px solid #C9A96A;border-bottom:1px solid #C9A96A;height:4px;font-size:0;line-height:0">&nbsp;</div>
</td></tr>
<tr><td style="padding:30px 32px 0">
<div style="font-size:13px;font-weight:700;letter-spacing:4px;color:#C9A96A">CONGRATULATIONS.</div>
<div style="margin-top:10px;font-size:38px;font-weight:800;line-height:1.05;color:#F4F0E6">You're ENKORT.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:26px;border-collapse:collapse">
${row("Venue", booking.venue)}${booking.court ? row("Court", booking.court) : ""}${row("When", when)}${row("Paid, court and booking fee", money(booking.amountCents))}${row("Booking reference", ref)}${booking.access?.code ? row("Gate code", booking.access.code) : ""}
</table>${booking.access?.notes ? `
<p style="font-size:14px;line-height:1.5;margin:20px 0 0;color:#F4F0E6;white-space:pre-line"><span style="display:block;font-size:11px;font-weight:700;letter-spacing:2px;color:#C9A96A;margin-bottom:6px">GETTING IN</span>${esc(booking.access.notes)}</p>` : ""}
<p style="font-size:14px;line-height:1.5;margin:24px 0;color:#D9D5CB">${note}</p>
<a href="${SITE}/account" style="display:inline-block;background:#C9A96A;color:#0A2C21;font-weight:800;text-decoration:none;border-radius:12px;padding:14px 22px">Your bookings</a>
</td></tr>
<tr><td style="padding:30px 32px 30px;font-size:11px;font-weight:700;letter-spacing:2px;color:#C9A96A">PLAY, MORE.</td></tr>
</table></div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [to], subject: `You're ENKORT: ${booking.venue}, ${when}`, text, html }),
    });
    if (!res.ok) console.error("booking-email", res.status, await res.text());
  } catch (e) {
    console.error("booking-email", e);
  }
}

// Tells the player their paid booking could not be placed with the venue and has been refunded. Never throws.
export async function sendBookingNotPlaced(to: string, b: { id: string; venue: string; startsAt: string; amountCents: number }): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  const when = sayWhen(b.startsAt);
  const text = [`We could not secure your court at ${b.venue} for ${when}.`, "", `The venue's system did not accept the booking, so you have been refunded ${money(b.amountCents)} in full. It reaches your card in a few business days.`, "", `Pick another time: ${SITE}`, "", "ENKORT"].join("\n");
  const html = `<div style="margin:0;padding:32px 16px;background:#0A2C21;font-family:Arial,Helvetica,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#0F3D2E;border-radius:16px"><tr><td style="padding:32px;color:#F4F0E6">
<div style="font-size:26px;font-weight:800;letter-spacing:1px">ENKORT</div>
<div style="margin-top:22px;font-size:28px;font-weight:800;line-height:1.1">We could not secure that court.</div>
<p style="font-size:15px;line-height:1.5;color:#D9D5CB">${esc(b.venue)}, ${esc(when)}. The venue's system did not accept the booking, so you have been refunded ${money(b.amountCents)} in full. It reaches your card in a few business days.</p>
<a href="${SITE}" style="display:inline-block;background:#C9A96A;color:#0A2C21;font-weight:800;text-decoration:none;border-radius:12px;padding:14px 22px">Pick another time</a>
</td></tr></table></div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: FROM, to: [to], subject: `Refunded: ${b.venue}, ${when}`, text, html }) });
    if (!res.ok) console.error("unplaced-email", res.status, await res.text());
  } catch (e) {
    console.error("unplaced-email", e);
  }
}

// Tells the venue's manager that a court has been booked and paid for on ENKORT. Never throws.
export async function sendVenueBooking(to: string, b: { id: string; venue: string; court: string | null; startsAt: string; amountCents: number; feeCents: number; player: string | null; phone: string | null; email: string | null }): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  const when = sayWhen(b.startsAt);
  const who = [b.player, b.phone, b.email].filter(Boolean).join(", ") || "Player details not given";
  const lines: [string, string][] = [["When", `${when}, one hour`], ["Court", b.court ?? "Court"], ["Player", who], ["Paid to you", money(b.amountCents)], ["Booking reference", b.id.slice(0, 8).toUpperCase()]];
  const text = [`New booking at ${b.venue}`, "", ...lines.map(([k, v]) => `${k}: ${v}`), "", `Your venue: ${SITE}/manage`, "", "ENKORT"].join("\n");
  const html = `<div style="margin:0;padding:32px 16px;background:#0A2C21;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#0F3D2E;border-radius:16px"><tr><td style="padding:32px">
<div style="font-size:26px;font-weight:800;letter-spacing:1px;color:#F4F0E6">ENKORT</div>
<div style="margin-top:22px;font-size:13px;font-weight:700;letter-spacing:4px;color:#C9A96A">NEW BOOKING</div>
<div style="margin-top:10px;font-size:28px;font-weight:800;line-height:1.1;color:#F4F0E6">${esc(b.venue)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px;border-collapse:collapse">
${lines.map(([k, v]) => `<tr><td style="padding:12px 0;border-bottom:1px solid #2A5A47;color:#C9D6CC;font-size:13px">${k}</td><td style="padding:12px 0;border-bottom:1px solid #2A5A47;text-align:right;font-size:15px;font-weight:700;color:#F4F0E6">${esc(v)}</td></tr>`).join("")}
</table>
<a href="${SITE}/manage" style="display:inline-block;margin-top:24px;background:#C9A96A;color:#0A2C21;font-weight:800;text-decoration:none;border-radius:12px;padding:14px 22px">Your venue</a>
</td></tr></table></div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [to], subject: `New booking: ${b.court ?? "court"}, ${when}`, text, html }),
    });
    if (!res.ok) console.error("venue-email", res.status, await res.text());
  } catch (e) {
    console.error("venue-email", e);
  }
}
