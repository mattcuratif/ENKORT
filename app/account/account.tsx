"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Booking = { id: string; starts_at: string; status: string; amount_cents: number; fee_cents: number; venues: { name: string } | null };

const STATUS: Record<string, string> = {
  pending: "Not paid",
  paid: "Paid, confirming with the venue",
  failed: "Payment failed",
  refunded: "Refunded",
  cancelled: "Cancelled",
};

const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Melbourne", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

type Venue = { id: string; label: string };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TIMES = [["early", "Early, before 9 am"], ["morning", "Morning, 9 am to 12 pm"], ["afternoon", "Afternoon, 12 to 5 pm"], ["evening", "Evening, after 5 pm"]];
const LEVELS = [["", "Prefer not to say"], ["new", "New to tennis"], ["social", "Social player"], ["intermediate", "Intermediate"], ["advanced", "Advanced"], ["competition", "Competition player"]];
const EXTRA = "home_venue_id, play_days, play_times, level, about, photo_path, alerts_opt_in, booking_msgs_opt_in, marketing_opt_in";

// Shrinks a chosen photo to a 400 pixel square JPEG in the browser, so uploads are small whatever the phone's camera makes.
async function square(file: File): Promise<Blob> {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 400;
  canvas.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 400, 400);
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("Could not read that photo"))), "image/jpeg", 0.85));
}

export default function Account({ venues }: { venues: Venue[] }) {
  const db = supabase();
  const [email, setEmail] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  // The profile fields below exist once the database has them. Until then this page shows and saves only the basic details.
  const [full, setFull] = useState(false);
  const [home, setHome] = useState("");
  const [days, setDays] = useState<string[]>([]);
  const [times, setTimes] = useState<string[]>([]);
  const [level, setLevel] = useState("");
  const [about, setAbout] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [alerts, setAlerts] = useState(false);
  const [bookingMsgs, setBookingMsgs] = useState(false);
  const [news, setNews] = useState(false);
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
        db.from("bookings").select("id, starts_at, status, amount_cents, fee_cents, venues(name)").order("starts_at", { ascending: false }).limit(20),
      ]);
      setName(player.data?.full_name ?? "");
      setPhone(player.data?.phone ?? "");
      setAddress(player.data?.address ?? "");
      const more = await db.from("players").select(EXTRA).eq("id", user.id).maybeSingle();
      if (!more.error && more.data) {
        const m = more.data;
        setFull(true);
        setHome(venues.find((v) => v.id === m.home_venue_id)?.label ?? "");
        setDays(m.play_days ?? []); setTimes(m.play_times ?? []); setLevel(m.level ?? ""); setAbout(m.about ?? "");
        setPhoto(m.photo_path ?? null); setAlerts(m.alerts_opt_in === true); setBookingMsgs(m.booking_msgs_opt_in === true); setNews(m.marketing_opt_in === true);
      }
      setBookings((booked.data as unknown as Booking[]) ?? []);
    })();
  }, [db, venues]);

  if (!db) return <p className="lede">Sign in is not switched on for this site yet.</p>;
  if (email === null) return <p className="lede">Loading.</p>;

  async function save() {
    if (!db) return;
    setBusy(true);
    setMessage(null);
    const { data } = await db.auth.getSession();
    const id = data.session?.user.id;
    if (!id) return location.replace("/login");
    const homeId = venues.find((v) => v.label.toLowerCase() === home.trim().toLowerCase())?.id ?? null;
    if (full && home.trim() && !homeId) { setMessage("Pick your home court from the list as you type."); setBusy(false); return; }
    const profile = full ? { home_venue_id: homeId, play_days: days, play_times: times, level: level || null, about: about.trim() || null, alerts_opt_in: alerts, booking_msgs_opt_in: bookingMsgs, marketing_opt_in: news } : {};
    const { error } = await db.from("players").update({ full_name: name || null, phone: phone || null, address: address || null, ...profile }).eq("id", id);
    let note = error ? error.message : "Saved.";
    if (!error && password) {
      const changed = await db.auth.updateUser({ password });
      note = changed.error ? changed.error.message : "Saved, and your password is updated.";
      if (!changed.error) setPassword("");
    }
    setMessage(note);
    setBusy(false);
  }

  async function upload(file: File | undefined) {
    if (!db || !file) return;
    setBusy(true); setMessage(null);
    try {
      const { data } = await db.auth.getSession();
      const id = data.session?.user.id;
      if (!id) return location.replace("/login");
      const path = `${id}/${Date.now()}.jpg`;
      const sent = await db.storage.from("avatars").upload(path, await square(file), { contentType: "image/jpeg" });
      if (sent.error) throw new Error(sent.error.message);
      const saved = await db.from("players").update({ photo_path: path }).eq("id", id);
      if (saved.error) throw new Error(saved.error.message);
      if (photo) await db.storage.from("avatars").remove([photo]);
      setPhoto(path);
    } catch (e) {
      setMessage(e instanceof Error ? `Photo not saved: ${e.message}` : "Photo not saved.");
    }
    setBusy(false);
  }

  async function removePhoto() {
    if (!db || !photo) return;
    const { data } = await db.auth.getSession();
    const id = data.session?.user.id;
    if (!id) return;
    await db.from("players").update({ photo_path: null }).eq("id", id);
    await db.storage.from("avatars").remove([photo]);
    setPhoto(null);
  }

  const flip = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const photoUrl = photo ? db.storage.from("avatars").getPublicUrl(photo).data.publicUrl : null;

  return (
    <>
      {full && (
        <div className="me">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photoUrl ? <img src={photoUrl} alt="Your profile photo" width={84} height={84} /> : <div className="noimg" aria-hidden="true">{(name || email || "?").slice(0, 1).toUpperCase()}</div>}
          <div>
            <label className="linkish" htmlFor="photo">{photo ? "Change photo" : "Add a photo"}</label>
            <input id="photo" type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
            {photo && <button type="button" className="linkish" onClick={removePhoto}>Remove</button>}
          </div>
        </div>
      )}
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
              <span>{"A$" + ((b.amount_cents + b.fee_cents) / 100).toFixed(2)} · {STATUS[b.status] ?? b.status}</span>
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
        {full && (
          <>
            <label htmlFor="home">Home court</label>
            <input id="home" list="homecourts" value={home} placeholder="Start typing a venue or suburb" onChange={(e) => setHome(e.target.value)} />
            <datalist id="homecourts">{venues.map((v) => <option key={v.id} value={v.label} />)}</datalist>
            <label id="daysl">Days you like to play</label>
            <div className="chips" role="group" aria-labelledby="daysl">{DAYS.map((d) => <button type="button" key={d} aria-pressed={days.includes(d)} onClick={() => flip(days, setDays, d)}>{d}</button>)}</div>
            <label id="timesl">Times you like to play</label>
            <div className="chips" role="group" aria-labelledby="timesl">{TIMES.map(([k, t]) => <button type="button" key={k} aria-pressed={times.includes(k)} onClick={() => flip(times, setTimes, k)}>{t}</button>)}</div>
            <label htmlFor="level">Your level (optional)</label>
            <select id="level" value={level} onChange={(e) => setLevel(e.target.value)}>{LEVELS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
            <label htmlFor="aboutme">About me (optional)</label>
            <textarea id="aboutme" rows={4} maxLength={600} value={about} placeholder="How long you have played, what you are looking for, who you like to hit with." onChange={(e) => setAbout(e.target.value)} />
            <div className="eyebrow" style={{ marginTop: 26 }}>What we can contact you about</div>
            <p className="note">Booking receipts and messages about your account are always sent. Everything below is your choice, and you can change it here any time.</p>
            <label className="tickrow"><input type="checkbox" checked={alerts} onChange={(e) => setAlerts(e.target.checked)} /><span>Court alerts: tell me when my home court or a time I like comes free, or a cancellation opens up.</span></label>
            <label className="tickrow"><input type="checkbox" checked={bookingMsgs} onChange={(e) => setBookingMsgs(e.target.checked)} /><span>Booking messages: reminders before I play, and a prompt to book again.</span></label>
            <label className="tickrow"><input type="checkbox" checked={news} onChange={(e) => setNews(e.target.checked)} /><span>News and offers from ENKORT and the venues I book.</span></label>
          </>
        )}
        <label htmlFor="newpassword">New password (leave blank to keep the current one)</label>
        <input id="newpassword" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="cta" disabled={busy}>Save</button>
        {message && <p className="formnote" role="status">{message}</p>}
      </form>
      <button type="button" className="textlink" onClick={async () => { await db.auth.signOut(); location.replace("/"); }}>Sign out</button>
    </>
  );
}
