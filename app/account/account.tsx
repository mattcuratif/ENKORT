"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Booking = { id: string; starts_at: string; status: string; amount_cents: number; venues: { name: string } | null };

const STATUS: Record<string, string> = {
  pending: "Not paid",
  paid: "Paid, confirming with the venue",
  failed: "Payment failed",
  refunded: "Refunded",
  cancelled: "Cancelled",
};

const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Melbourne", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function Account() {
  const db = supabase();
  const [email, setEmail] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!db) return;
    (async () => {
      const { data } = await db.auth.getSession();
      const user = data.session?.user;
      if (!user) return location.replace("/login");
      setEmail(user.email ?? "");
      const [player, booked] = await Promise.all([
        db.from("players").select("full_name, phone, address").eq("id", user.id).maybeSingle(),
        db.from("bookings").select("id, starts_at, status, amount_cents, venues(name)").order("starts_at", { ascending: false }).limit(20),
      ]);
      setName(player.data?.full_name ?? "");
      setPhone(player.data?.phone ?? "");
      setAddress(player.data?.address ?? "");
      setBookings((booked.data as unknown as Booking[]) ?? []);
    })();
  }, [db]);

  if (!db) return <p className="lede">Sign in is not switched on for this site yet.</p>;
  if (email === null) return <p className="lede">Loading.</p>;

  async function save() {
    if (!db) return;
    setBusy(true);
    setMessage(null);
    const { data } = await db.auth.getSession();
    const id = data.session?.user.id;
    if (!id) return location.replace("/login");
    const { error } = await db.from("players").update({ full_name: name || null, phone: phone || null, address: address || null }).eq("id", id);
    let note = error ? error.message : "Saved.";
    if (!error && password) {
      const changed = await db.auth.updateUser({ password });
      note = changed.error ? changed.error.message : "Saved, and your password is updated.";
      if (!changed.error) setPassword("");
    }
    setMessage(note);
    setBusy(false);
  }

  return (
    <>
      <h1 className="title">{name || "Welcome."}</h1>
      <p className="lede">{email}</p>
      <div className="sec">
        <div className="eyebrow">Your bookings</div>
        {bookings.length === 0 ? (
          <p className="note">No bookings yet. <a href="/">Find a court</a>.</p>
        ) : (
          bookings.map((b) => (
            <div className="kv" key={b.id}>
              <span>{b.venues?.name ?? "Court"}, {when(b.starts_at)}</span>
              <span>{"A$" + (b.amount_cents / 100).toFixed(2)} · {STATUS[b.status] ?? b.status}</span>
            </div>
          ))
        )}
      </div>
      <form className="form sec" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="eyebrow">Your details</div>
        <label htmlFor="name">Name</label>
        <input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        <label htmlFor="phone">Mobile</label>
        <input id="phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <label htmlFor="address">Address, to show your closest courts</label>
        <input id="address" autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} />
        <label htmlFor="newpassword">New password (leave blank to keep the current one)</label>
        <input id="newpassword" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="cta" disabled={busy}>Save</button>
        {message && <p className="formnote" role="status">{message}</p>}
      </form>
      <button type="button" className="textlink" onClick={async () => { await db.auth.signOut(); location.replace("/"); }}>Sign out</button>
    </>
  );
}
