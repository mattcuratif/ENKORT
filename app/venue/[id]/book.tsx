"use client";

import { useEffect, useState } from "react";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { Elements, ExpressCheckoutElement, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { track } from "@/lib/track";
import { supabase } from "@/lib/supabase";
import { DAYS_AHEAD, FIRST_START, LAST_START, ZONE, melbourneDate, melbourneMinutes } from "@/lib/when";

const money = (cents: number) => "A$" + (cents / 100).toFixed(2);
import { bookingFee } from "@/lib/fee";

// amount is the total charged: court is the venue's price, fee is ENKORT's booking fee on top.
type Quote = { clientSecret: string; venue: string; when: string; amount: number; court: number; fee: number };
type Day = { value: string; label: string };
// A free hour at a venue with live availability: start time, the venue's price in cents, ENKORT's booking fee, and how many courts are free then.
type FreeHour = { time: string; cents: number; fee?: number; courts: number };

const TIMES = Array.from({ length: (LAST_START - FIRST_START) / 30 + 1 }, (_, i) => {
  const m = FIRST_START + i * 30;
  const h = Math.floor(m / 60);
  const value = `${String(h).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return { value, minutes: m, label: `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}` };
});

function Pay({ quote, onBack }: { quote: Quote; onBack: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // True once Stripe says Apple Pay or Google Pay can be used on this device.
  const [wallets, setWallets] = useState(false);

  // Apple Pay and Google Pay: the player approves in the wallet's own sheet, and the payment is confirmed from there.
  async function payByWallet() {
    if (!stripe || !elements) return;
    setBusy(true);
    setError("");
    const { error } = await stripe.confirmPayment({ elements, clientSecret: quote.clientSecret, confirmParams: { return_url: `${window.location.origin}/book/done` } });
    if (error) {
      setError(error.message || "The payment did not go through.");
      setBusy(false);
    }
  }

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setError("");
    const { error } = await stripe.confirmPayment({ elements, confirmParams: { return_url: `${window.location.origin}/book/done` } });
    if (error) {
      setError(error.message || "The payment did not go through.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={pay}>
      {/* Apple Pay and Google Pay first, as one-tap buttons, shown only where the device has one. Card entry sits below. */}
      <div style={wallets ? { marginBottom: 14 } : { display: "none" }}>
        <ExpressCheckoutElement
          options={{ buttonHeight: 50, buttonType: { applePay: "book", googlePay: "book" }, paymentMethods: { applePay: "always", googlePay: "always", link: "never", paypal: "never", amazonPay: "never", klarna: "never" } }}
          onReady={(e) => setWallets(Boolean(e.availablePaymentMethods))}
          onConfirm={payByWallet}
        />
      </div>
      {wallets && <p className="note" style={{ textAlign: "center" }}>or pay by card</p>}
      <div className="stripebox"><PaymentElement options={{ wallets: { applePay: "never", googlePay: "never" } }} /></div>
      <button className="cta" type="submit" disabled={!stripe || busy}>{busy ? "Paying…" : `Pay ${money(quote.amount)}`}</button>
      <button type="button" className="textlink" disabled={busy} onClick={onBack}>Change the time</button>
      <div role="status">{error && <p className="formnote">{error}</p>}</div>
    </form>
  );
}

// feed: the venue is known to have live court times. A venue that takes its bookings on ENKORT is only known once the server is asked,
// so every venue asks. children is what to show when the venue cannot be booked on ENKORT at all.
export default function Book({ venueId, price, feed, children }: { venueId: string; price: number | null; feed: boolean; children?: React.ReactNode }) {
  const db = supabase();
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  const [days, setDays] = useState<Day[]>([]);
  // Today's date in Melbourne and the earliest start still open today (an hour from now), so times already gone are not offered.
  const [today, setToday] = useState({ date: "", earliest: 0 });
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  // Live venues only: the free hours on the chosen day. "loading" while they are fetched, "down" if they could not be read.
  const [free, setFree] = useState<FreeHour[] | "loading" | "down">("loading");
  // live: the picker shows the venue's real free hours. null until the server has said which kind of venue this is.
  const [live, setLive] = useState<boolean | null>(feed ? true : null);
  // real: the site is taking real money. payable: the server says this venue can be paid for; with real money that is only a venue set up on ENKORT.
  const real = Boolean(key?.startsWith("pk_live_"));
  const [payable, setPayable] = useState<boolean | null>(null);
  const [stripe, setStripe] = useState<Promise<Stripe | null> | null>(null);

  // The list of days depends on today's date, so it is built in the browser after the page loads, not when the page is built.
  useEffect(() => {
    const now = Date.now();
    const label = new Intl.DateTimeFormat("en-AU", { timeZone: ZONE, weekday: "short", day: "numeric", month: "short" });
    const list = Array.from({ length: DAYS_AHEAD }, (_, i) => {
      const at = new Date(now + i * 86_400_000);
      return { value: melbourneDate(at), label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : label.format(at) };
    });
    // A day is 23 or 25 hours long when the clocks change, so drop any date that comes up twice.
    const earliest = melbourneMinutes(new Date(now)) + 60;
    setToday({ date: melbourneDate(new Date(now)), earliest });
    // Once the last start of the day is less than an hour away, today is no longer offered.
    const unique = list.filter((d, i) => list.findIndex((x) => x.value === d.value) === i).filter((d, i) => i > 0 || earliest <= LAST_START);
    setDays(unique);
    // A player sent off to sign in comes back to the day and time they had picked.
    let kept: { venueId?: string; date?: string; time?: string } = {};
    try {
      kept = JSON.parse(sessionStorage.getItem("enkort_booking") ?? "{}");
      sessionStorage.removeItem("enkort_booking");
    } catch {}
    const mine = kept.venueId === venueId;
    setDate(mine && unique.some((d) => d.value === kept.date) ? kept.date! : unique[0].value);
    const keptDay = mine && unique.some((d) => d.value === kept.date) ? kept.date! : unique[0].value;
    if (mine && TIMES.some((t) => t.value === kept.time && (keptDay !== melbourneDate(new Date(now)) || t.minutes >= earliest))) setTime(kept.time!);
  }, [venueId]);

  // A live venue's free hours are read fresh for each day the player looks at.
  useEffect(() => {
    if (!date) return;
    let current = true;
    setFree("loading");
    fetch(`/api/availability?venueId=${encodeURIComponent(venueId)}&date=${date}`)
      .then((res) => res.json())
      .then((body) => {
        if (!current) return;
        if (typeof body.open === "boolean") setPayable(body.open);
        if (body.live === false) return setLive(false);
        setLive(true);
        if (body.down || !Array.isArray(body.times)) return setFree("down");
        setFree(body.times as FreeHour[]);
        // A time picked on another day, or one that has since gone, is dropped.
        setTime((t) => ((body.times as FreeHour[]).some((h) => h.time === t) ? t : ""));
      })
      .catch(() => { if (current) { if (feed) setFree("down"); else setLive(false); } });
    return () => { current = false; };
  }, [feed, venueId, date]);

  useEffect(() => track("view_item", { venue: venueId }), [venueId]);

  // A venue with no price that is not live cannot be booked here. Until the server answers, show the same thing, so nothing flashes.
  if (price === null && live !== true) return <>{children}</>;

  // Booking only shows where payments and sign in are both switched on. With real money it also waits for the server to say this venue is open.
  if (!db || !key || !(key.startsWith("pk_test_") || real) || (real && payable !== true)) return <p className="lede vnote">Booking on Enkort opens soon. You will book and pay here, in one tap.</p>;

  function toSignIn() {
    try {
      sessionStorage.setItem("enkort_booking", JSON.stringify({ venueId, date, time }));
    } catch {}
    location.assign(`/login?next=${encodeURIComponent(location.pathname)}`);
  }

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (!db || !key) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await db.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return toSignIn();
      const res = await fetch("/api/bookings/intent", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ venueId, date, time, attempt: crypto.randomUUID() }),
      });
      const body = await res.json();
      if (res.status === 401) return toSignIn();
      if (!res.ok) throw new Error(body.error);
      setStripe(loadStripe(key));
      setQuote(body as Quote);
      track("begin_checkout", { venue: venueId, value: typeof body.amount === "number" ? body.amount / 100 : undefined });
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Something went wrong. Try again.");
    }
    setBusy(false);
  }

  if (quote && stripe) {
    return (
      <div className="panel book">
        {!real && <div className="eyebrow brass">Sandbox · test cards only</div>}
        <div className="kv"><span>{quote.venue}, court, one hour</span><span>{money(quote.court)}</span></div>
        <div className="kv"><span>Booking fee</span><span>{money(quote.fee)}</span></div>
        <div className="kv"><span>Total</span><strong>{money(quote.amount)}</strong></div>
        <div className="kv"><span>When</span><span>{quote.when}</span></div>
        <Elements stripe={stripe} options={{ clientSecret: quote.clientSecret, appearance: { theme: "flat", variables: { colorPrimary: "#0F3D2E", colorText: "#0A2C21", colorBackground: "#F4F0E6", borderRadius: "12px" } } }}>
          <Pay quote={quote} onBack={() => setQuote(null)} />
        </Elements>
      </div>
    );
  }

  const label = (value: string) => TIMES.find((t) => t.value === value)?.label ?? value;
  const hours = Array.isArray(free) ? free : [];
  // Live venues offer only the hours the venue has free. Other venues offer every time that has not already gone.
  const open = live
    ? hours.map((h) => ({ value: h.time, label: `${label(h.time)} · ${money(h.cents + (h.fee ?? bookingFee(h.cents)))} · ${h.courts} ${h.courts === 1 ? "court" : "courts"} free` }))
    : TIMES.filter((t) => date !== today.date || t.minutes >= today.earliest);
  const chosen = hours.find((h) => h.time === time);
  const cents = live ? chosen?.cents ?? null : price !== null ? Math.round(price * 100) : null;
  // What the player pays: the venue's price plus the booking fee. Shown in full before they book.
  const fee = cents !== null ? chosen?.fee ?? bookingFee(cents) : null;
  const total = cents !== null && fee !== null ? cents + fee : null;
  const none = live && Array.isArray(free) && free.length === 0;

  return (
    <form className="panel book" onSubmit={start}>
      {real ? live && <div className="eyebrow brass">Live court times</div> : <div className="eyebrow brass">{live ? "Live court times · sandbox, test cards only" : "Sandbox · test cards only"}</div>}
      <label htmlFor="day">Day</label>
      <select id="day" required value={date} onChange={(e) => { setDate(e.target.value); if (e.target.value === today.date && TIMES.some((t) => t.value === time && t.minutes < today.earliest)) setTime(""); }}>
        {days.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
      </select>
      <label htmlFor="time">Start time, one hour</label>
      <select id="time" required value={time} onChange={(e) => setTime(e.target.value)}>
        <option value="" disabled>{live && free === "loading" ? "Checking the courts…" : none ? "No free hour on this day" : "Pick a time"}</option>
        {open.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
      </select>
      <button className="cta" type="submit" disabled={busy || days.length === 0 || (live === true && !chosen)}>{busy ? "One moment…" : total !== null ? `Book for ${money(total)}` : "Book"}</button>
      {cents !== null && fee !== null && <p className="note">Court {money(cents)} plus a {money(fee)} booking fee. The venue receives its price in full.</p>}
      {none && <p className="formnote">No free hour on this day. Try another day.</p>}
      {live && free === "down" && <p className="formnote">Court times cannot be checked right now. Try again shortly.</p>}
      <p className="note">You are asking for this time. Enkort confirms the court with the venue, and refunds you in full if the venue cannot take it.</p>
      <div role="status">{error && <p className="formnote">{error}</p>}</div>
    </form>
  );
}
