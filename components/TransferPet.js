"use client";
// Admin only: move a pet (and optionally the rest of its family) to another foster's account.
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { Avatar, Sheet } from "./ui";

export default function TransferPet({ a, onMoved }) {
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState(null);
  const [q, setQ] = useState("");
  const [pick, setPick] = useState(null);
  const [family, setFamily] = useState([]);
  const [withFamily, setWithFamily] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const start = async () => {
    setOpen(true); setPick(null); setQ(""); setErr("");
    const ors = [a.litter_id && `litter_id.eq.${a.litter_id}`, a.mom_id && `mom_id.eq.${a.mom_id}`, a.mom_id && `id.eq.${a.mom_id}`, `mom_id.eq.${a.id}`].filter(Boolean).join(",");
    const [p, f] = await Promise.all([
      // Everyone with an account, newest first, so someone who just signed up is at the top.
      supabase.from("profiles").select("id,name,photo_url,is_foster,is_admin,created_at").neq("id", a.foster_id).order("created_at", { ascending: false }),
      supabase.from("animals").select("id,name").or(ors).eq("foster_id", a.foster_id).neq("id", a.id),
    ]);
    setPeople(p.data || []);
    setFamily(f.data || []);
  };

  const move = async () => {
    setBusy(true); setErr("");
    const ids = [a.id, ...(withFamily ? family.map((x) => x.id) : [])];
    // A member who isn't a foster yet couldn't edit their pet, so turn foster on for them.
    if (!pick.is_foster && !pick.is_admin) {
      const { error } = await supabase.from("profiles").update({ is_foster: true }).eq("id", pick.id);
      if (error) { setBusy(false); setErr("Couldn't make them a foster. Try again."); return; }
    }
    const { error } = await supabase.from("animals").update({ foster_id: pick.id }).in("id", ids);
    setBusy(false);
    if (error) { setErr("Couldn't move it. Try again."); return; }
    setOpen(false);
    onMoved(pick, ids.length);
  };

  const shown = (people || []).filter((p) => (p.name || "").toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <button className="btn ghost block transfer-btn" onClick={start}>Move to another foster</button>
      {open && (
        <Sheet
          title={pick ? "Move to " + (pick.name || "this foster") : `Move ${a.name} to…`}
          onClose={() => setOpen(false)}
          footer={pick && (
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn ghost" style={{ flex: 1 }} onClick={() => setPick(null)}>Back</button>
              <button className="btn" style={{ flex: 2 }} disabled={busy} onClick={move}>{busy ? "Moving…" : "Move"}</button>
            </div>
          )}
        >
          {!pick ? (
            <>
              <p className="hint" style={{ marginTop: 0 }}>Anyone who has logged in shows up here, newest first.</p>
              <input className="transfer-search" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} />
              {people === null && <div className="hint">Loading…</div>}
              {people && shown.length === 0 && <div className="hint">No fosters found.</div>}
              {shown.map((p) => (
                <button key={p.id} className="transfer-row" onClick={() => setPick(p)}>
                  <Avatar src={p.photo_url} name={p.name} size={36} />
                  <span>{p.name || "No name"}</span>
                  {!p.is_foster && !p.is_admin && <span className="transfer-tag">Member</span>}
                </button>
              ))}
            </>
          ) : (
            <>
              <div className="transfer-row" style={{ cursor: "default" }}>
                <Avatar src={pick.photo_url} name={pick.name} size={44} />
                <span>{pick.name || "No name"}</span>
              </div>
              <p style={{ lineHeight: 1.5 }}><b>{a.name}</b> will show “Fostered by {pick.name || "them"}”. They can edit it, and Message will go to them.{!pick.is_foster && !pick.is_admin && " This also makes them a foster."}</p>
              {family.length > 0 && (
                <label className="transfer-fam">
                  <input type="checkbox" checked={withFamily} onChange={(e) => setWithFamily(e.target.checked)} />
                  <span>Also move the family ({family.map((x) => x.name).join(", ")})</span>
                </label>
              )}
              {err && <p className="hint" style={{ color: "var(--red)" }}>{err}</p>}
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
