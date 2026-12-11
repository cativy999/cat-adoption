"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Header from "@/components/Header";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState("login"); // login | signup | forgot | reset
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [next, setNext] = useState("/");

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const n = p.get("next");
    if (n && n.startsWith("/")) setNext(n);
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((e) => { if (e === "PASSWORD_RECOVERY") setMode("reset"); });
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(e) {
    e.preventDefault();
    setErr(""); setMsg("");
    if (!supabase) return setErr("Supabase is not connected yet.");
    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
        if (error) throw error;
        router.push(next);
      } else if (mode === "signup") {
        if (pw.length < 8) throw new Error("Use at least 8 characters for your password.");
        const { data, error } = await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: `${window.location.origin}/profile` } });
        if (error) throw error;
        if (data.session) router.push("/profile?welcome=1");
        else setMsg(`We sent a link to ${email}. Open it to finish creating your account.`);
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/login` });
        if (error) throw error;
        setMsg(`If ${email} has an account, a reset link is on its way.`);
      } else if (mode === "reset") {
        if (pw.length < 8) throw new Error("Use at least 8 characters for your password.");
        const { error } = await supabase.auth.updateUser({ password: pw });
        if (error) throw error;
        router.push("/profile");
      }
    } catch (e) {
      setErr(e.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const title = { login: "Log in", signup: "Create account", forgot: "Reset password", reset: "Choose a new password" }[mode];

  return (
    <main>
      <Header back="/" />
      <div className="narrow" style={{ paddingTop: 24, paddingBottom: 48 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.02em" }}>{mode === "signup" ? "Join Foster to Forever" : mode === "login" ? "Welcome back" : title}</h1>
        <p style={{ marginTop: 8, color: "var(--soft)", fontSize: 15, lineHeight: 1.5 }}>
          {mode === "reset" ? "Type a new password for your account." : "Log in to comment, message fosters, and add animals if you foster."}
        </p>

        {(mode === "login" || mode === "signup") && (
          <div className="tabs" style={{ marginTop: 24 }}>
            <button className={mode === "login" ? "on" : ""} onClick={() => { setMode("login"); setErr(""); setMsg(""); }}>Log in</button>
            <button className={mode === "signup" ? "on" : ""} onClick={() => { setMode("signup"); setErr(""); setMsg(""); }}>Create account</button>
          </div>
        )}

        <form onSubmit={submit} style={{ marginTop: 8 }}>
          {mode !== "reset" && (
            <label className="field">
              <span className="lbl">Email</span>
              <input className="inp" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
          )}
          {mode !== "forgot" && (
            <label className="field">
              <span className="lbl">{mode === "reset" ? "New password" : "Password"}</span>
              <input className="inp" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required value={pw} onChange={(e) => setPw(e.target.value)} />
              {mode !== "login" && <div className="hint">At least 8 characters.</div>}
            </label>
          )}
          {err && <div className="err" role="alert">{err}</div>}
          {msg && <div className="notice" style={{ margin: "16px 0 0" }}>{msg}</div>}
          <button className="btn block" style={{ marginTop: 24 }} disabled={busy}>{busy ? "One moment…" : title}</button>
        </form>

        <div style={{ marginTop: 20, textAlign: "center", fontSize: 14 }}>
          {mode === "login" && <button className="link" onClick={() => { setMode("forgot"); setErr(""); }}>Forgot password?</button>}
          {mode === "forgot" && <button className="link" onClick={() => setMode("login")}>Back to log in</button>}
        </div>
      </div>
    </main>
  );
}
