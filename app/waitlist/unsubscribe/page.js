"use client";
import Link from "next/link";
import { useState } from "react";
import Header from "@/components/Header";

// A button, not an automatic unsubscribe: email scanners open links, and that shouldn't remove anyone.
export default function Unsubscribe() {
  const [state, setState] = useState("ask"); // ask | busy | done | error
  async function go() {
    setState("busy");
    const t = new URLSearchParams(window.location.search).get("t");
    const r = await fetch(`/api/waitlist/unsubscribe?t=${encodeURIComponent(t || "")}`, { method: "POST" }).catch(() => null);
    setState(r?.ok ? "done" : "error");
  }
  return (
    <main>
      <Header back="/" line />
      <div className="narrow" style={{ paddingTop: 56, textAlign: "center" }}>
        {state === "done" ? (
          <>
            <h1 style={{ fontSize: 26 }}>You&apos;re unsubscribed</h1>
            <p style={{ color: "var(--soft)", lineHeight: 1.5, marginTop: 10 }}>No more waiting list emails. You can join again any time from a listing page.</p>
            <Link className="btn" href="/" style={{ marginTop: 20 }}>See the pets</Link>
          </>
        ) : (
          <>
            <h1 style={{ fontSize: 26 }}>Stop the weekly emails?</h1>
            <p style={{ color: "var(--soft)", lineHeight: 1.5, marginTop: 10 }}>You won&apos;t get new-pet emails from Foster to Forever anymore.</p>
            <button className="btn" style={{ marginTop: 20 }} onClick={go} disabled={state === "busy"}>{state === "busy" ? "Unsubscribing…" : "Unsubscribe"}</button>
            {state === "error" && <div className="err" role="alert">That didn&apos;t work. The link may be cut off. Please try again.</div>}
          </>
        )}
      </div>
    </main>
  );
}
