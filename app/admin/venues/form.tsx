"use client";

import { useState } from "react";

type Result = { venue: string; accountId: string; created: boolean; status: string; link: string };

export default function Form({ venues }: { venues: { id: string; name: string }[] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(""); setResult(null);
    try {
      const res = await fetch("/api/admin/venue-account", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${String(f.get("token") ?? "").trim()}` },
        body: JSON.stringify({ venueId: f.get("venue"), email: f.get("email") }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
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
      <label htmlFor="email">Venue's email (only needed the first time)</label>
      <input id="email" name="email" type="email" autoComplete="off" />
      <button className="cta" type="submit" disabled={busy}>{busy ? "Working…" : "Get onboarding link"}</button>
      <div role="status">
        {error && <p className="note">{error}</p>}
        {result && (
          <div className="results" style={{ marginTop: 22 }}>
            <div className="kv"><span>Venue</span><span>{result.venue}</span></div>
            <div className="kv"><span>Stripe account</span><span>{result.accountId}{result.created ? " (new)" : ""}</span></div>
            <div className="kv"><span>Can be paid</span><span>{result.status === "active" ? "Yes" : `Not yet (${result.status})`}</span></div>
            <p className="note" style={{ marginTop: 14, wordBreak: "break-all" }}>{result.link}</p>
            <button type="button" className="uselocation" onClick={() => navigator.clipboard.writeText(result.link)}>Copy link</button>
          </div>
        )}
      </div>
    </form>
  );
}
