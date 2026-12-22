"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Header from "@/components/Header";
import { Icon } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { authFetch } from "@/lib/authFetch";
import { COORDINATOR } from "@/lib/coordinator";
import { CAPACITY, capacityText, checkApplication, HOME, SPECIES } from "@/lib/fosterApply";
import { supabase } from "@/lib/supabase";
import "./apply.css";

const EMPTY = { species: "", capacity: 0, city: "", name: "", phone: "", home: null }; // home: null = not answered yet

export default function Apply() {
  const { user, profile, loading } = useAuth();
  const [f, setF] = useState(EMPTY);
  const [state, setState] = useState("loading"); // loading, form, done, closed
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k, v) => { setErr(""); setF((x) => ({ ...x, [k]: v })); };

  useEffect(() => {
    if (!profile) return;
    let gone = false;
    (async () => {
      const [mine, contact] = await Promise.all([
        authFetch("/api/foster-application"),
        supabase.from("contacts").select("phone").eq("user_id", profile.id).maybeSingle(),
      ]);
      if (gone) return;
      if (!mine.ok) { setErr(mine.error); return setState("closed"); }
      const a = mine.data.application;
      if (a) { setF(a); setEditing(true); return setState("done"); }
      setF({ ...EMPTY, name: profile.name || "", phone: contact.data?.phone || "" });
      setState("form");
    })();
    return () => { gone = true; };
  }, [profile?.id]);

  async function send(e) {
    e.preventDefault();
    const { error: bad } = checkApplication(f);
    if (bad) return setErr(bad);
    if (!f.home) return setErr("Tell us who's at home, or pick None.");
    setBusy(true); setErr("");
    const r = await authFetch("/api/foster-application", { method: "POST", body: f });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setF(r.data.application);
    setEditing(true);
    setState("done");
    window.scrollTo(0, 0);
  }

  async function leave() {
    setBusy(true); setErr("");
    const r = await authFetch("/api/foster-application", { method: "DELETE" });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setF({ ...EMPTY, name: f.name, phone: f.phone });
    setEditing(false);
    setState("form");
  }

  const toggleHome = (k) => set("home", f.home?.includes(k) ? f.home.filter((x) => x !== k) : [...(f.home || []), k]);
  const chip = (on, label, onClick) => <button key={label} type="button" className={"chip" + (on ? " on" : "")} aria-pressed={on} onClick={onClick}>{label}</button>;

  return (
    <main>
      <Header back="/" line />
      {/* ph-no-capture: keep people's answers out of the visit recordings */}
      <div className="narrow apply ph-no-capture">
        {!loading && !user ? (
          <>
            <h1>Want to foster?</h1>
            <p className="apply-sub">Give a cat or dog a place to stay until they find a home. Log in, answer a few quick questions, and we&apos;ll add you to our foster list.</p>
            <Link className="btn block" style={{ marginTop: 24 }} href="/login?next=/apply">Log in to apply</Link>
            <p className="hint" style={{ textAlign: "center" }}>New here? Logging in makes your account.</p>
          </>
        ) : state === "loading" ? (
          <div className="empty">Loading…</div>
        ) : state === "closed" ? (
          <div className="empty" role="alert">{err}</div>
        ) : state === "done" ? (
          <>
            <span className="apply-ok">{Icon.check(28)}</span>
            <h1>Thanks! You&apos;re on the list.</h1>
            <p className="apply-sub">A coordinator will text you at {f.phone} if there&apos;s a match.</p>
            {err && <div className="err" role="alert">{err}</div>}
            <p className="apply-next">While you wait, see who needs a home:</p>
            <div className="apply-meet">
              <Link className="btn" href="/list/cats">Meet the cats</Link>
              <Link className="btn" href="/list/dogs">Meet the dogs</Link>
            </div>
            <div className="apply-row">
              <button className="link apply-leave" onClick={() => setState("form")}>Change my answers</button>
              <button className="link apply-leave" onClick={leave} disabled={busy}>{busy ? "One moment…" : "Take me off the list"}</button>
            </div>
          </>
        ) : (
          <form onSubmit={send} noValidate>
            <h1>Apply to foster</h1>
            <fieldset>
              <legend>What would you like to foster?</legend>
              <div className="seg">{Object.entries(SPECIES).map(([k, l]) => chip(f.species === k, k === "both" ? "Either" : l, () => set("species", k)))}</div>
            </fieldset>
            <fieldset>
              <legend>How many do you have room for?</legend>
              <div className="seg">{CAPACITY.map((n) => chip(f.capacity === n, capacityText(n), () => set("capacity", n)))}</div>
            </fieldset>
            <fieldset>
              <legend>Any pets or kids at home?</legend>
              <div className="seg">
                {Object.entries(HOME).map(([k, l]) => chip(Boolean(f.home?.includes(k)), l, () => toggleHome(k)))}
                {chip(f.home?.length === 0, "None", () => set("home", []))}
              </div>
            </fieldset>
            <label className="field">
              <span className="lbl">What city do you live in?</span>
              <input className="inp" value={f.city} onChange={(e) => set("city", e.target.value)} maxLength={60} autoComplete="address-level2" placeholder="Torrance" />
            </label>
            <label className="field">
              <span className="lbl">Your name</span>
              <input className="inp" value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={60} autoComplete="name" />
            </label>
            <label className="field">
              <span className="lbl">Phone number for texts</span>
              <input className="inp" type="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} maxLength={30} autoComplete="tel" placeholder="(555) 123-4567" />
            </label>
            <p className="apply-share">We&apos;ll share your name, phone number and answers with {COORDINATOR.name}, {COORDINATOR.role}, so you can get a text when there&apos;s a match. Other visitors can&apos;t see them.</p>
            {err && <div className="err" role="alert">{err}</div>}
            <button className="btn block" style={{ marginTop: 16 }} disabled={busy}>{busy ? "Sending…" : editing ? "Save my answers" : "Apply to foster"}</button>
          </form>
        )}
      </div>
    </main>
  );
}
