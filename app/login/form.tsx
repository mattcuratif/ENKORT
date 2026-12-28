"use client";

import { track } from "@/lib/track";

import { useEffect, useState } from "react";
import { ssoProviders, supabase } from "@/lib/supabase";

type Step = "signin" | "create" | "code";
const SSO_LABEL = { google: "Continue with Google", apple: "Continue with Apple" } as const;

export default function LoginForm() {
  const db = supabase();
  const [step, setStep] = useState<Step>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Already signed in, or just back from Google or Apple: move on.
  useEffect(() => {
    if (!db) return;
    // A player sent here from a venue page goes back to it after signing in. Only paths on this site are accepted.
    const asked = new URLSearchParams(location.search).get("next");
    if (asked && /^\/[\w\-/]*$/.test(asked) && !asked.startsWith("//")) sessionStorage.setItem("enkort_next", asked);
    const leave = () => {
      const next = sessionStorage.getItem("enkort_next");
      sessionStorage.removeItem("enkort_next");
      location.replace(next || "/account");
    };
    db.auth.getSession().then(({ data }) => data.session && leave());
    const { data } = db.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) leave();
    });
    return () => data.subscription.unsubscribe();
  }, [db]);

  if (!db) return <p className="lede">Sign in is not switched on for this site yet.</p>;

  async function run(action: () => Promise<string | null>) {
    setBusy(true);
    setMessage(null);
    try {
      setMessage(await action());
    } catch {
      setMessage("Something went wrong. Try again.");
    }
    setBusy(false);
  }

  const signIn = () =>
    run(async () => {
      const { error } = await db.auth.signInWithPassword({ email, password });
      return error ? error.message : null;
    });

  const create = () =>
    run(async () => {
      const { data, error } = await db.auth.signUp({ email, password, options: { data: { full_name: name } } });
      if (!error) track("sign_up");
      if (error) return error.message;
      if (data.session) return null;
      setStep("code");
      return "We sent a code to " + email + ". Enter it to finish.";
    });

  const sendCode = () =>
    run(async () => {
      if (!email) return "Enter your email first.";
      const { error } = await db.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      if (error) return error.message;
      setStep("code");
      return "We sent a code to " + email + ".";
    });

  const verify = () =>
    run(async () => {
      const { error } = await db.auth.verifyOtp({ email, token: code.trim(), type: "email" });
      return error ? error.message : null;
    });

  const sso = (provider: "google" | "apple") =>
    run(async () => {
      const { error } = await db.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + "/login" } });
      return error ? error.message : null;
    });

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        if (step === "signin") signIn();
        else if (step === "create") create();
        else verify();
      }}
    >
      {step === "code" ? (
        <>
          <label htmlFor="code">Code from your email</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="cta" disabled={busy}>Continue</button>
          <button type="button" className="textlink" disabled={busy} onClick={sendCode}>Send a new code</button>
          <button type="button" className="textlink" onClick={() => { setStep("signin"); setMessage(null); }}>Use a password instead</button>
        </>
      ) : (
        <>
          {step === "create" && (
            <>
              <label htmlFor="name">Name</label>
              <input id="name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
            </>
          )}
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete={step === "create" ? "new-password" : "current-password"} minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
          <button className="cta" disabled={busy}>{step === "create" ? "Create account" : "Sign in"}</button>
          <button type="button" className="textlink" disabled={busy} onClick={sendCode}>Email me a code instead</button>
          {step === "create" ? (
            <button type="button" className="textlink" onClick={() => { setStep("signin"); setMessage(null); }}>I already have an account</button>
          ) : (
            <div className="newhere">
              <span>New to Enkort?</span>
              <button type="button" className="pillbtn" onClick={() => { setStep("create"); setMessage(null); }}>Create an account</button>
            </div>
          )}
          {ssoProviders.length > 0 && (
            <div className="sso">
              {ssoProviders.map((p) => (
                <button key={p} type="button" className="pillbtn" disabled={busy} onClick={() => sso(p)}>{SSO_LABEL[p]}</button>
              ))}
            </div>
          )}
        </>
      )}
      {message && <p className="formnote" role="status">{message}</p>}
    </form>
  );
}
