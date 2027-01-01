"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Header from "@/components/Header";
import PetPhoto from "@/components/PetPhoto";
import { Avatar, Icon, ProfileLoading, StatusChip } from "@/components/ui";
import { useAuth, canAdd } from "@/lib/auth";
import { authFetch } from "@/lib/authFetch";
import { ageText } from "@/lib/pets";
import { isOffline, supabase, uploadPhoto } from "@/lib/supabase";

export default function Profile() {
  const router = useRouter();
  const { user, profile, loading, failed, refresh } = useAuth();
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState(null);
  const [contact, setContact] = useState({ email: "", phone: "", prefers: "email" });
  const [animals, setAnimals] = useState([]);
  const [tab, setTab] = useState("all");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");
  const filled = useRef({}); // what the settings form already holds
  const [welcome, setWelcome] = useState(false);
  const [applied, setApplied] = useState(false);

  useEffect(() => { setWelcome(new URLSearchParams(window.location.search).has("welcome")); }, []);
  useEffect(() => { if (!loading && !user) router.replace("/login?next=/profile"); }, [loading, user, router]);

  useEffect(() => {
    if (!profile) return;
    // The profile reloads whenever someone comes back to the tab. Fill the form only once, or it wipes what they typed.
    if (filled.current.id !== profile.id) {
      filled.current = { id: profile.id };
      setName(profile.name || "");
      setPhoto(profile.photo_url || null);
    }
    const form = filled.current;
    if (!form.contact) supabase.from("contacts").select("*").eq("user_id", profile.id).maybeSingle().then(({ data }) => {
      if (!data || form.contact) return;
      form.contact = true;
      setContact({ email: data.email || "", phone: data.phone || "", prefers: data.prefers || "email" });
    });
    supabase.from("animals").select("*").eq("foster_id", profile.id).order("created_at", { ascending: false }).then(({ data }) => setAnimals(data || []));
    authFetch("/api/foster-application").then((r) => setApplied(Boolean(r.data?.application)));
  }, [profile]);

  if (!profile) return <main><Header back="/" /><ProfileLoading failed={failed} retry={refresh} /></main>;

  const foster = canAdd(profile);
  const roleText = [foster ? "Foster" : null, profile.is_admin ? "Admin" : null].filter(Boolean);
  const cats = animals.filter((a) => a.species === "cat").length;
  const dogs = animals.length - cats;
  const shown = animals.filter((a) => tab === "all" || a.species === tab);
  const byStatus = (s) => animals.filter((a) => a.status === s).length;

  async function pickPhoto(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setErr("");
    try {
      const url = await uploadPhoto(user.id, f);
      setPhoto(url);
      await supabase.from("profiles").update({ photo_url: url }).eq("id", user.id);
      refresh();
    } catch (e) { setErr(e.message); }
  }

  async function save(e) {
    e.preventDefault();
    setSaving(true); setErr(""); setSaved(false);
    const typed = { email: contact.email.trim() || null, phone: contact.phone.trim() || null, prefers: contact.prefers };
    // If the saved details never loaded, don't erase them with the empty boxes.
    const details = filled.current.contact ? typed : Object.fromEntries(Object.entries(typed).filter(([k, v]) => v && k !== "prefers"));
    const [a, b] = await Promise.all([
      supabase.from("profiles").update({ name: name.trim() }).eq("id", user.id).select("id"),
      Object.keys(details).length ? supabase.from("contacts").update(details).eq("user_id", user.id).select("user_id") : { data: [true] },
    ]);
    setSaving(false);
    const error = a.error || b.error;
    if (error) return setErr(isOffline(error) ? "Couldn't reach the site, so this isn't saved yet. Check your connection and tap Save again." : error.message);
    if (!a.data.length || !b.data.length) return setErr("This isn't saved. Your login may have ended: log in again, then save.");
    setSaved(true);
    refresh();
  }

  async function logout() {
    await supabase.auth.signOut({ scope: "local" }); // this device only
    router.push("/");
  }

  return (
    <main style={{ paddingBottom: foster ? 90 : 0 }}>
      <Header back="/" line />
      <div className="narrow" style={{ maxWidth: 640, paddingTop: 24, paddingBottom: 40 }}>
        {welcome && <div className="notice" style={{ margin: "0 0 20px" }}>Welcome! Add your name and photo so people know who they&apos;re talking to.</div>}

        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <label style={{ position: "relative", cursor: "pointer" }} aria-label="Change photo">
            <Avatar src={photo} name={name} size={88} />
            <span style={{ position: "absolute", right: -2, bottom: -2, width: 32, height: 32, borderRadius: "50%", background: "#fff", boxShadow: "var(--shadow)", display: "flex", alignItems: "center", justifyContent: "center" }}>{Icon.camera(18)}</span>
            <input type="file" accept="image/*" onChange={pickPhoto} className="sr" />
          </label>
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 700 }}>{profile.name || "Your name"}</h1>
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              {roleText.length ? roleText.map((r) => <span key={r} className="status">{r}</span>) : <span className="status adopted">Member</span>}
            </div>
          </div>
        </div>

        {foster && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 28, padding: "18px 0", borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)", textAlign: "center" }}>
              {[[animals.length, "Animals"], [cats, "Kittens"], [dogs, "Puppies"]].map(([n, l]) => (
                <div key={l}><div style={{ fontSize: 28, fontWeight: 800 }}>{n}</div><div style={{ fontSize: 13, color: "var(--soft)" }}>{l}</div></div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 16, marginTop: 12, fontSize: 13, color: "var(--soft)", justifyContent: "center" }}>
              <span>{byStatus("available")} available</span><span>{byStatus("soon")} available soon</span><span>{byStatus("adopted")} adopted</span>
            </div>

            <h2 style={{ fontSize: 20, fontWeight: 700, marginTop: 32 }}>My animals</h2>
            <div className="tabs" style={{ marginTop: 12 }}>
              {[["all", "All"], ["cat", "Kittens"], ["dog", "Puppies"]].map(([k, l]) => (
                <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
              ))}
            </div>
            <div style={{ marginTop: 8 }}>
              {shown.length === 0 && <div className="empty" style={{ padding: "28px 0" }}>Nothing here yet. Tap “Add animal” to post your first one.</div>}
              {familyGroups(shown).map((g, gi) =>
                g.length > 1 ? (
                  <FamilyGroup key={gi} g={g} />
                ) : (
                  <Row key={g[0].id} a={g[0]} />
                )
              )}
            </div>
          </>
        )}

        {applied ? (
          <div className="notice" style={{ margin: "28px 0 0", display: "flex", alignItems: "center", gap: 12 }}>
            <img src="/img/pixel-puppy.svg" alt="" width={42} height={47} style={{ flex: "none" }} />
            <span><b>You&apos;re on our foster list.</b> A coordinator will text you if there&apos;s a match.</span>
          </div>
        ) : !foster && (
          <div className="notice" style={{ margin: "28px 0 0" }}>
            <b>Want to foster a cat or dog?</b> Answer a few quick questions and we&apos;ll add you to our foster list.
            <div style={{ marginTop: 12 }}><Link className="btn" href="/apply">Apply to foster</Link></div>
          </div>
        )}

        {!foster && (
          <div className="notice" style={{ margin: "12px 0 0" }}>
            <b>Fostering a cat or dog with us?</b> Post them here so people can meet them.
            <div style={{ marginTop: 12 }}><Link className="btn ghost" href="/add">{Icon.plus(18)} Add animal</Link></div>
          </div>
        )}

        {profile.is_admin && <AdminFosters me={profile.id} />}

        <h2 style={{ fontSize: 20, fontWeight: 700, marginTop: 36 }}>Settings</h2>
        <form onSubmit={save}>
          <label className="field">
            <span className="lbl">Name people see</span>
            <input className="inp" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} />
          </label>
          <label className="field">
            <span className="lbl">Email for messages</span>
            <input className="inp" type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} />
          </label>
          <label className="field">
            <span className="lbl">Phone for texts {foster ? "" : "(optional)"}</span>
            <input className="inp" type="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder="(555) 123-4567" />
            {foster && <div className="hint">Only people who are logged in can see your email and phone, when they tap “Message”.</div>}
          </label>
          {err && <div className="err">{err}</div>}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 20 }}>
            <button className="btn" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
            {saved && <span style={{ fontSize: 14, color: "var(--soft)" }}>Saved</span>}
          </div>
        </form>

        <button className="link" onClick={logout} style={{ marginTop: 36, color: "var(--soft)", fontWeight: 500 }}>Log out</button>
      </div>

      {foster && (
        <div className="bar" style={{ position: "fixed", left: 0, right: 0 }}>
          <div style={{ maxWidth: 640, margin: "0 auto" }}>
            <Link className="btn block" href="/add">{Icon.plus(18)} Add animal</Link>
          </div>
        </div>
      )}
    </main>
  );
}

// Put animals linked by mom or litter into the same group.
function familyGroups(list) {
  const parent = new Map(list.map((a) => [a.id, a.id]));
  const find = (x) => (parent.get(x) === x ? x : find(parent.get(x)));
  const join = (x, y) => parent.has(x) && parent.has(y) && parent.set(find(x), find(y));
  const byLitter = {};
  list.forEach((a) => {
    if (a.mom_id) join(a.id, a.mom_id);
    if (a.litter_id) { if (byLitter[a.litter_id]) join(a.id, byLitter[a.litter_id]); else byLitter[a.litter_id] = a.id; }
  });
  const groups = new Map();
  list.forEach((a) => { const r = find(a.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(a); });
  return [...groups.values()].map((g) => g.sort((x, y) => (x.id === y.mom_id ? -1 : y.id === x.mom_id ? 1 : 0)));
}

function FamilyGroup({ g }) {
  const [open, setOpen] = useState(false);
  const names = g.map((a) => a.name).join(", ");
  return (
    <div className={"famgroup" + (open ? " open" : "")}>
      <button type="button" className="famgroup-h" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="famdots" aria-hidden="true">{g.slice(0, 4).map((a) => (a.photos?.[0] ? <PetPhoto key={a.id} src={a.photos[0]} /> : <span key={a.id} />))}</span>
        <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
          <b style={{ color: "#000" }}>Family · {g.length}</b>
          <span className="famnames">{names}</span>
        </span>
        <span style={{ transform: open ? "rotate(90deg)" : "none", transition: "transform .25s ease", display: "inline-flex" }}>{Icon.chevron()}</span>
      </button>
      {open && g.map((a) => <Row key={a.id} a={a} mom={g.find((m) => m.id === a.mom_id)} />)}
    </div>
  );
}

function Row({ a, mom }) {
  return (
    <div className="prow">
      <Link href={`/animal/${a.code}`} style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
        {a.photos?.[0] ? <PetPhoto src={a.photos[0]} style={{ width: 56, height: 56, borderRadius: 8, objectFit: "cover" }} /> : <span style={{ width: 56, height: 56, borderRadius: 8, border: "1px solid var(--line)" }} />}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 700 }}>{a.name} <span style={{ color: "var(--soft)", fontWeight: 600, fontSize: 13 }}>· {a.code}</span></div>
          <div style={{ fontSize: 13, color: "var(--soft)", marginTop: 2 }}>{ageText(a)}{mom ? ` · ${mom.name}'s baby` : ""}</div>
          <div style={{ marginTop: 6 }}><StatusChip status={a.status} /></div>
        </div>
      </Link>
      <Link className="link" href={`/add?edit=${a.code}`} style={{ fontSize: 14 }}>Edit</Link>
    </div>
  );
}

function AdminFosters({ me }) {
  const [people, setPeople] = useState([]);
  const load = () => supabase.from("profiles").select("*").eq("is_foster", true).neq("id", me).order("created_at").then(({ data }) => setPeople(data || []));
  useEffect(() => { load(); }, []);
  const remove = async (id) => { await supabase.from("profiles").update({ is_foster: false }).eq("id", id); load(); };
  return (
    <div style={{ marginTop: 36 }}>
      <h2 style={{ fontSize: 20, fontWeight: 700 }}>Fosters <span style={{ fontSize: 13, color: "var(--soft)", fontWeight: 500 }}>Admin</span></h2>
      {people.length === 0 && <div className="hint">No other fosters yet.</div>}
      {people.map((p) => (
        <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: "1px solid var(--line)" }}>
          <Avatar src={p.photo_url} name={p.name} size={40} />
          <div style={{ flex: 1, fontWeight: 600 }}>{p.name || "No name"}</div>
          <button className="btn ghost" style={{ height: 36 }} onClick={() => remove(p.id)}>Remove</button>
        </div>
      ))}
    </div>
  );
}
