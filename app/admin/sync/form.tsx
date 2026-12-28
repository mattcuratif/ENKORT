"use client";

import { useState } from "react";

export default function Form() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function run(e: React.FormEvent<HTMLFormElement>, check: boolean) {
    const token = new FormData(e.currentTarget).get("token");
    setBusy(true); setNote("");
    try {
      const res = await fetch("/api/admin/sync-venues", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${String(token ?? "").trim()}` }, body: JSON.stringify({ check }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Something went wrong");
      setNote(check
        ? `The site lists ${d.onSite} venues. The database holds ${d.inDatabase}. ${d.missing} are missing.`
        : `Added ${d.added}. The database now holds ${d.inDatabase}. ${d.missing} still missing.`);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={(e) => { e.preventDefault(); const add = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "add"; run(e, !add); }}>
      <label htmlFor="token">Admin token</label>
      <input id="token" name="token" type="password" autoComplete="off" required />
      <button className="cta" type="submit" value="check" disabled={busy}>{busy ? "Working…" : "Check"}</button>
      <button className="cta" type="submit" value="add" disabled={busy}>Add missing venues</button>
      <div role="status">{note && <p className="formnote">{note}</p>}</div>
    </form>
  );
}
