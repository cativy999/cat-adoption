"use client";
import { useEffect, useState } from "react";
import posthog from "posthog-js";
import { Icon } from "./ui";

const SIBLING = { kittens: "cats", cats: "kittens", puppies: "dogs", dogs: "puppies" };
const LABEL = { kittens: "kittens", cats: "adult cats", puppies: "puppies", dogs: "adult dogs" };
const DISMISS_KEY = "waitlist-dismissed-at";
const JOINED_KEY = "waitlist-joined";
const WEEK = 7 * 864e5;

// Email box + "also add" checkbox. Used inline on empty pages and inside the pop-up bar.
function JoinForm({ slug, onDone, autoFocus }) {
  const [email, setEmail] = useState("");
  const [both, setBoth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function submit(e) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const categories = both ? [slug, SIBLING[slug]] : [slug];
    const r = await fetch("/api/waitlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, categories }) }).catch(() => null);
    const j = await r?.json().catch(() => ({}));
    setBusy(false);
    if (!r?.ok) return setErr(j?.error || "Couldn't save that. Check your connection and try again.");
    try { localStorage.setItem(JOINED_KEY, "1"); posthog.capture("waitlist_join", { lists: categories }); } catch {}
    onDone(j.confirmed ? "Saved! You'll get new pets weekly." : "Saved! Check your email to confirm.");
  }
  return (
    <form className="wl-form" onSubmit={submit} noValidate>
      <div className="wl-row">
        <input className="inp" type="email" inputMode="email" autoComplete="email" placeholder="Your email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Your email" autoFocus={autoFocus} required />
        <button className="btn" disabled={busy || !email.trim()}>{busy ? "Saving…" : "Join"}</button>
      </div>
      <label className="wl-both">
        <input type="checkbox" checked={both} onChange={(e) => setBoth(e.target.checked)} /> Also tell me about {LABEL[SIBLING[slug]]}
      </label>
      {err && <div className="err" role="alert">{err}</div>}
    </form>
  );
}

// Empty listing page: the sign-up sits right under the pixel pet.
export function WaitlistInline({ slug, onToast }) {
  const [done, setDone] = useState("");
  if (done) return <p className="wl-inline-done">{done}</p>;
  return (
    <div className="wl-inline">
      <p className="wl-title">Join the waiting list</p>
      <p className="wl-sub">Get one email a week when new {LABEL[slug]} are posted.</p>
      <JoinForm slug={slug} onDone={(m) => { setDone(m); onToast?.(m); }} />
    </div>
  );
}

// Listing page with pets: a small bar slides up after a few seconds, shakes once,
// and opens into the email box when tapped. Closing it hides it for a week.
export function WaitlistBar({ slug, onToast }) {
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
            <b>Get new {LABEL[slug]} weekly</b>
            <button className="wl-x" onClick={close} aria-label="Close">{Icon.x(16)}</button>
          </div>
          <JoinForm slug={slug} autoFocus onDone={(m) => { setShow(false); onToast?.(m); }} />
        </>
      ) : (
        <>
          <button className="wl-open" onClick={() => { setOpen(true); try { posthog.capture("waitlist_open"); } catch {} }}>
            <span className="wl-bell" aria-hidden="true">🔔</span>
            <span>Get new {LABEL[slug]} by email, weekly</span>
          </button>
          <button className="wl-x" onClick={close} aria-label="Close">{Icon.x(16)}</button>
        </>
      )}
    </div>
  );
}
