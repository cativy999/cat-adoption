"use client";
import { useEffect, useState } from "react";
import posthog from "posthog-js";
import { EMAIL_LISTS } from "@/lib/pets";
import { Icon } from "./ui";

const LABEL = { cat: "cats", dog: "dogs" };
const DISMISS_KEY = "waitlist-dismissed-at";
const JOINED_KEY = "waitlist-joined";
const WEEK = 7 * 864e5;

// Email box + cats / dogs checkboxes, starting on the one being looked at. Used inline on empty pages and inside the pop-up bar.
function JoinForm({ species, onDone, autoFocus }) {
  const [email, setEmail] = useState("");
  const [picked, setPicked] = useState([species]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function submit(e) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const categories = EMAIL_LISTS.filter((l) => picked.includes(l.species)).flatMap((l) => l.slugs);
    const r = await fetch("/api/waitlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, categories }) }).catch(() => null);
    const j = await r?.json().catch(() => ({}));
    setBusy(false);
    if (!r?.ok) return setErr(j?.error || "Couldn't save that. Check your connection and try again.");
    try { localStorage.setItem(JOINED_KEY, "1"); posthog.capture("waitlist_join", { lists: picked }); } catch {}
    onDone(j.confirmed ? "Saved! You'll get new pets weekly." : "Saved! Check your email to confirm.");
  }
  return (
    <form className="wl-form" onSubmit={submit} noValidate>
      <div className="wl-row">
        <input className="inp" type="email" inputMode="email" autoComplete="email" placeholder="Your email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Your email" autoFocus={autoFocus} required />
        <button className="btn" disabled={busy || !email.trim() || !picked.length}>{busy ? "Saving…" : "Join"}</button>
      </div>
      <div className="wl-pick" role="group" aria-label="Email me about">
        {EMAIL_LISTS.map((l) => (
          <label key={l.species} className="wl-both">
            <input type="checkbox" checked={picked.includes(l.species)} onChange={(e) => setPicked(e.target.checked ? [...picked, l.species] : picked.filter((x) => x !== l.species))} /> {l.name}
          </label>
        ))}
      </div>
      {err && <div className="err" role="alert">{err}</div>}
    </form>
  );
}

// Empty listing page: the sign-up sits right under the pixel pet.
export function WaitlistInline({ species, onToast }) {
  const [done, setDone] = useState("");
  if (done) return <p className="wl-inline-done">{done}</p>;
  return (
    <div className="wl-inline">
      <p className="wl-title">Join the waiting list</p>
      <p className="wl-sub">Get one email a week when new {LABEL[species]} are posted.</p>
      <JoinForm species={species} onDone={(m) => { setDone(m); onToast?.(m); }} />
    </div>
  );
}

// Listing page with pets: a small bar slides up after a few seconds, shakes once,
// and opens into the email box when tapped. Closing it hides it for a week.
export function WaitlistBar({ species, onToast }) {
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(JOINED_KEY)) return;
      if (Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) < WEEK) return;
    } catch {}
    const t = setTimeout(() => setShow(true), 4000);
    return () => clearTimeout(t);
  }, []);

  if (!show) return null;
  const close = () => { setShow(false); try { localStorage.setItem(DISMISS_KEY, String(Date.now())); posthog.capture("waitlist_dismiss"); } catch {} };
  return (
    <div className={"wl-bar" + (open ? " open" : "")} role="region" aria-label="Waiting list">
      {open ? (
        <>
          <div className="wl-bar-head">
            <b>Get new {LABEL[species]} weekly</b>
            <button className="wl-x" onClick={close} aria-label="Close">{Icon.x(16)}</button>
          </div>
          <JoinForm species={species} autoFocus onDone={(m) => { setShow(false); onToast?.(m); }} />
        </>
      ) : (
        <>
          <button className="wl-open" onClick={() => { setOpen(true); try { posthog.capture("waitlist_open"); } catch {} }}>
            <span className="wl-bell" aria-hidden="true">🔔</span>
            <span>Get new {LABEL[species]} by email, weekly</span>
          </button>
          <button className="wl-x" onClick={close} aria-label="Close">{Icon.x(16)}</button>
        </>
      )}
    </div>
  );
}

// A quiet white card mixed into the pet grid (after the first 3 rows, then every 6 rows).
// Tap to open the email box. Hidden once this browser has joined.
export function WaitlistCard({ species, onToast }) {
  const [hidden, setHidden] = useState(true);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState("");
  useEffect(() => { try { setHidden(!!localStorage.getItem(JOINED_KEY)); } catch { setHidden(false); } }, []);
  if (hidden && !done) return null;
  if (done) return <div className="wl-card"><p className="wl-inline-done" style={{ margin: 0 }}>{done}</p></div>;
  return (
    <div className="wl-card">
      {open ? (
        <>
          <p className="wl-title" style={{ marginTop: 0 }}>Get new {LABEL[species]} by email</p>
          <p className="wl-sub">One email a week. Unsubscribe anytime.</p>
          <JoinForm species={species} autoFocus onDone={(m) => { setDone(m); onToast?.(m); }} />
        </>
      ) : (
        <button className="wl-card-btn" onClick={() => { setOpen(true); try { posthog.capture("waitlist_open", { from: "card" }); } catch {} }}>
          <span className="wl-card-ic" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>Looking for {species === "cat" ? "a kitten" : "a puppy"}?</b>
            <span className="wl-card-sub">Get new ones in your inbox, once a week.</span>
          </span>
          <span className="wl-card-go">Join {Icon.chevron(14)}</span>
        </button>
      )}
    </div>
  );
}
