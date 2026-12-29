"use client";
// Admin only: people who applied to foster, and the private links sent to the coordinator.
import { useCallback, useEffect, useState } from "react";
import { Sheet } from "./ui";
import { authFetch } from "@/lib/authFetch";
import { COORDINATOR } from "@/lib/coordinator";
import { capacityText, homeText, SPECIES, telHref } from "@/lib/fosterApply";

const day = (d) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Los_Angeles" });
const linkFor = (token) => `${window.location.origin}/foster-list/${token}`;

export default function FosterApplicants({ since }) {
  const [data, setData] = useState(null);
  const [picked, setPicked] = useState([]);
  const [made, setMade] = useState(null); // the link just created: { token, names }
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const r = await authFetch("/api/admin/fosters");
    if (r.ok) return setData(r.data);
    setErr(r.data?.setup ? "One setup step left: run the foster applications SQL in Supabase." : r.error);
  }, []);
  useEffect(() => { load(); }, [load]);

  const people = data?.people || [];
  const name = (id) => people.find((p) => p.id === id)?.name;
  const toggle = (id) => setPicked((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));

  async function share() {
    setBusy(true); setErr("");
    const r = await authFetch("/api/admin/fosters", { method: "POST", body: { ids: picked } });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setMade({ token: r.data.token, names: picked.map(name).join(", ") });
    setPicked([]);
    load();
  }

  async function turnOff(id) {
    setBusy(true); setErr("");
    const r = await authFetch("/api/admin/fosters", { method: "PATCH", body: { off: id } });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    load();
  }

  async function remove(p) {
    if (!window.confirm(`Take ${p.name} off the list? They'll also disappear from any link you've shared.`)) return;
    setBusy(true); setErr("");
    const r = await authFetch("/api/admin/fosters", { method: "DELETE", body: { id: p.id } });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setPicked((x) => x.filter((id) => id !== p.id));
    load();
  }

  async function copy(token) {
    try {
      await navigator.clipboard.writeText(linkFor(token));
      setCopied(token);
      setTimeout(() => setCopied(""), 1800);
    } catch { setErr("Couldn't copy the link. Try again."); }
  }

  async function send(token) {
    if (!navigator.share) return copy(token);
    try { await navigator.share({ text: "People who want to foster:", url: linkFor(token) }); } catch {} // closing the share menu isn't an error
  }

  return (
    <section className="fapps ph-no-capture">
      <h2>Want to foster</h2>
      {err && <div className="err" role="alert">{err}</div>}
      {!data && !err && <p className="note">Loading…</p>}
      {data && people.length === 0 && <p className="note">Nobody yet. Tell people: “Log in and tap Apply to foster.”</p>}
      {people.length > 0 && (
        <>
          <div className="fapps-top">
            <span className="note">Tick who to send to {COORDINATOR.name}.</span>
            <button className="link" onClick={() => setPicked(picked.length === people.length ? [] : people.map((p) => p.id))}>{picked.length === people.length ? "Clear" : "Select all"}</button>
          </div>
          {people.map((p) => {
            const sent = data.shares.find((s) => s.people.includes(p.id)); // newest first
            return (
              <div key={p.id} className="fapp">
                <label>
                  <input type="checkbox" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} />
                  <span>
                    <b>{p.name}{since && new Date(p.created_at) > new Date(since) && <span className="adm-new">New</span>}</b>
                    <span>{SPECIES[p.species]} · room for {capacityText(p.capacity)} · {p.city}</span>
                    <span>At home: {homeText(p.home)}</span>
                    <span className="soft">Applied {day(p.created_at)}{sent ? ` · Shared ${day(sent.created_at)}` : ""}</span>
                  </span>
                </label>
                <span className="fapp-side">
                  <a href={`tel:${telHref(p.phone)}`}>{p.phone}</a>
                  <button className="link" disabled={busy} onClick={() => remove(p)} aria-label={`Remove ${p.name}`}>Remove</button>
                </span>
              </div>
            );
          })}
          <button className="btn block fapps-go" disabled={!picked.length || busy} onClick={share}>
            {busy ? "One moment…" : picked.length ? `Share ${picked.length} with ${COORDINATOR.name}` : `Share with ${COORDINATOR.name}`}
          </button>
        </>
      )}
      {data?.shares.length > 0 && (
        <>
          <h3>Links you&apos;ve shared</h3>
          {data.shares.map((s) => (
            <div key={s.id} className="flink">
              <span>
                <b>{day(s.created_at)}{s.on ? "" : " · Off"}</b>
                <span className="soft">{s.people.map(name).filter(Boolean).join(", ") || "Nobody left on this one"}</span>
              </span>
              {s.on && (
                <span className="flink-btns">
                  <button className="link" onClick={() => copy(s.token)}>{copied === s.token ? "Copied!" : "Copy"}</button>
                  <button className="link" disabled={busy} onClick={() => turnOff(s.id)}>Turn off</button>
                </span>
              )}
            </div>
          ))}
        </>
      )}
      {made && (
        <Sheet title="Your link is ready" onClose={() => setMade(null)}>
          <div className="ph-no-capture">
            <p style={{ lineHeight: 1.5 }}>It shows <b>{made.names}</b>, with their phone numbers. Anyone who has the link can open it, so send it only to {COORDINATOR.name}. You can turn it off anytime.</p>
            <button className="btn block" onClick={() => send(made.token)}>Send to {COORDINATOR.name}</button>
            <button className="btn ghost block" style={{ marginTop: 10 }} onClick={() => copy(made.token)}>{copied === made.token ? "Copied!" : "Copy link"}</button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
