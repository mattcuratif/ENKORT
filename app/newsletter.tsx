"use client";

import { useState } from "react";
import { track } from "@/lib/track";

export default function Newsletter() {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [note, setNote] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("busy"); setNote("");
    try {
      const res = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: f.get("email"), company: f.get("company"), source: location.pathname }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      setState("done");
      track("sign_up");
    } catch (err) {
      setState("idle");
      setNote(err instanceof Error && err.message ? err.message : "Could not sign you up right now.");
    }
  }

  return (
    <form className="news" onSubmit={submit}>
      <div className="eyebrow brass">The ENKORT newsletter</div>
      <h2>New courts, open hours and offers. First.</h2>
      {state === "done" ? <p className="formnote" role="status">You're in. See you on court.</p> : (
        <>
          <div className="wherebox">
            <input name="email" type="email" required autoComplete="email" placeholder="Your email" aria-label="Your email" />
            <button type="submit" disabled={state === "busy"}>{state === "busy" ? "…" : "Join"}</button>
          </div>
          <input name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hp" />
          <p className="note">One email now and then. Unsubscribe any time.</p>
          <div role="status">{note && <p className="formnote">{note}</p>}</div>
        </>
      )}
    </form>
  );
}
