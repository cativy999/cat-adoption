"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Header from "@/components/Header";
import { rememberNext, takeNext } from "@/lib/afterLogin";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

const GOOGLE = (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

export default function Login() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState("");
  const [next, setNext] = useState("/");

  useEffect(() => {
    const n = new URLSearchParams(window.location.search).get("next");
    if (n && n.startsWith("/")) setNext(n);
  }, []);

  // Coming back from Google or the email link: go where they were headed.
  useEffect(() => {
    if (loading || !user) return;
    takeNext(); // got here the normal way, so the home page needn't remember it
    router.replace(next);
  }, [loading, user, next, router]);

  const back = () => `${window.location.origin}/login?next=${encodeURIComponent(next)}`;

  async function google() {
    setErr("");
    rememberNext(next);
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: back() } });
    if (error) setErr(error.message);
  }

  async function emailLink(e) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    rememberNext(next);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: back(), shouldCreateUser: true } });
    setBusy(false);
    if (error) return setErr(error.message);
    setSent(email.trim());
  }

  return (
    <main>
      <Header back="/" />
      <div className="narrow" style={{ paddingTop: 24, paddingBottom: 48 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.02em" }}>Log in or sign up</h1>
        <p style={{ marginTop: 8, color: "var(--soft)", fontSize: 15, lineHeight: 1.5 }}>
          Log in to comment, message fosters, and add animals if you foster. No password needed.
        </p>

        {sent ? (
          <div className="notice" style={{ margin: "28px 0 0" }}>
            <b>Check your email.</b> We sent a link to {sent}. Tap it on this device to log in.
            <div style={{ marginTop: 12 }}><button className="link" onClick={() => setSent("")}>Use a different email</button></div>
          </div>
        ) : (
          <>
            <button className="btn block ghost" style={{ marginTop: 28, borderColor: "var(--line2)" }} onClick={google}>
              {GOOGLE} Continue with Google
            </button>

            <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "24px 0 4px", color: "var(--soft)", fontSize: 13 }}>
              <span style={{ flex: 1, height: 1, background: "var(--line)" }} />or<span style={{ flex: 1, height: 1, background: "var(--line)" }} />
            </div>

            <form onSubmit={emailLink}>
              <label className="field" style={{ marginTop: 12 }}>
                <span className="lbl">Email</span>
                <input className="inp" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </label>
              <button className="btn block" style={{ marginTop: 16 }} disabled={busy || !email.trim()}>{busy ? "Sending…" : "Email me a login link"}</button>
              <div className="hint" style={{ textAlign: "center" }}>New here? The same link creates your account.</div>
            </form>
          </>
        )}
        {err && <div className="err" role="alert" style={{ marginTop: 16 }}>{err}</div>}
      </div>
    </main>
  );
}
