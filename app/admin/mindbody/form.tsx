"use client";

import { useState } from "react";

type Step = { step: string; ok: boolean; detail: string };

export default function Form() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [steps, setSteps] = useState<Step[]>([]);

  async function run(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const token = new FormData(e.currentTarget).get("token");
    setBusy(true); setNote(""); setSteps([]);
    try {
      const res = await fetch("/api/admin/mindbody-check", { method: "POST", headers: { Authorization: `Bearer ${String(token ?? "").trim()}` } });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Something went wrong");
      setSteps(d.steps ?? []);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={run}>
      <label htmlFor="token">Admin token</label>
      <input id="token" name="token" type="password" autoComplete="off" required />
      <button className="cta" type="submit" disabled={busy}>{busy ? "Working…" : "Run the check"}</button>
      <div role="status">
        {note && <p className="formnote">{note}</p>}
        {steps.map((s) => (
          <div className="kv" key={s.step}><span>{s.ok ? "Passed" : "Failed"}: {s.step}</span><strong>{s.detail}</strong></div>
        ))}
      </div>
    </form>
  );
}
