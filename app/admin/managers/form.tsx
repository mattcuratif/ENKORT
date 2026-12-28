"use client";

import { useState } from "react";

export default function Form({ venues }: { venues: { id: string; name: string }[] }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setNote("");
    try {
      const res = await fetch("/api/admin/venue-manager", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${String(f.get("token") ?? "").trim()}` },
        body: JSON.stringify({ venueId: f.get("venue"), email: f.get("email") }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      setNote(`${data.email} now manages ${data.venue}. They sign in and go to /manage.`);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={submit}>
      <label htmlFor="token">Admin token</label>
      <input id="token" name="token" type="password" autoComplete="off" required />
      <label htmlFor="venue">Venue</label>
      <select id="venue" name="venue" required>{venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
      <label htmlFor="email">Manager's ENKORT login email</label>
      <input id="email" name="email" type="email" autoComplete="off" required />
      <button className="cta" type="submit" disabled={busy}>{busy ? "Working…" : "Link manager"}</button>
      <div role="status">{note && <p className="formnote">{note}</p>}</div>
    </form>
  );
}
