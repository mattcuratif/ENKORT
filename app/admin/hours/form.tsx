"use client";

import { useState } from "react";

type Row = { venue_id: string; name: string; suburb: string; offered: number; unsold: number; unsold_cents: number; reopened: number; since: string };
type Report = { days: number; lastRun: string | null; rows: number; venues: Row[] };
const money = (cents: number) => "A$" + Math.round(cents / 100).toLocaleString("en-AU");

export default function Form() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [report, setReport] = useState<Report | null>(null);

  async function run(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true); setNote("");
    try {
      const res = await fetch("/api/admin/hours", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${String(form.get("token") ?? "").trim()}` }, body: JSON.stringify({ days: Number(form.get("days")) }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Something went wrong");
      setReport(d as Report);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  const total = report?.venues.reduce((t, v) => ({ offered: t.offered + v.offered, unsold: t.unsold + v.unsold, cents: t.cents + v.unsold_cents, reopened: t.reopened + v.reopened }), { offered: 0, unsold: 0, cents: 0, reopened: 0 });

  return (
    <>
      <form className="panel" onSubmit={run}>
        <label htmlFor="token">Admin token</label>
        <input id="token" name="token" type="password" autoComplete="off" required />
        <label htmlFor="days">Period</label>
        <select id="days" name="days" defaultValue="7"><option value="1">Last day</option><option value="7">Last 7 days</option><option value="28">Last 28 days</option></select>
        <button className="cta" type="submit" disabled={busy}>{busy ? "Working…" : "Show"}</button>
        <div role="status">{note && <p className="formnote">{note}</p>}</div>
      </form>
      {report && total && (
        <div className="results" style={{ marginTop: 26 }}>
          <div className="kv"><span>Last reading</span><span>{report.lastRun ? new Date(report.lastRun).toLocaleString("en-AU", { timeZone: "Australia/Melbourne" }) : "Not yet run"}</span></div>
          <div className="kv"><span>Venues with hours in the period</span><strong>{report.venues.length}</strong></div>
          <div className="kv"><span>Court hours offered</span><strong>{total.offered.toLocaleString("en-AU")}</strong></div>
          <div className="kv"><span>Court hours unsold</span><strong>{total.unsold.toLocaleString("en-AU")}</strong></div>
          <div className="kv"><span>Value of unsold hours</span><strong>{money(total.cents)}</strong></div>
          <div className="kv"><span>Hours that came back after a cancellation</span><strong>{total.reopened.toLocaleString("en-AU")}</strong></div>
          {report.venues.slice(0, 60).map((v) => (
            <div className="kv" key={v.venue_id}><span>{v.name}, {v.suburb}: {v.unsold.toLocaleString("en-AU")} of {v.offered.toLocaleString("en-AU")} unsold{v.reopened ? `, ${v.reopened} reopened` : ""}</span><strong>{money(v.unsold_cents)}</strong></div>
          ))}
        </div>
      )}
    </>
  );
}
