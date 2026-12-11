"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Header from "@/components/Header";
import { Avatar, Icon, StatusChip } from "@/components/ui";
import { useAuth, canAdd } from "@/lib/auth";
import { ageText } from "@/lib/pets";
import { supabase, uploadPhoto } from "@/lib/supabase";

export default function Profile() {
  const router = useRouter();
  const { user, profile, loading, refresh } = useAuth();
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState(null);
  const [contact, setContact] = useState({ email: "", phone: "", prefers: "email" });
  const [animals, setAnimals] = useState([]);
  const [tab, setTab] = useState("all");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");
  const [welcome, setWelcome] = useState(false);

  useEffect(() => { setWelcome(new URLSearchParams(window.location.search).has("welcome")); }, []);
  useEffect(() => { if (!loading && !user) router.replace("/login?next=/profile"); }, [loading, user, router]);

  useEffect(() => {
    if (!profile) return;
    setName(profile.name || "");
    setPhoto(profile.photo_url || null);
    supabase.from("contacts").select("*").eq("user_id", profile.id).maybeSingle().then(({ data }) => data && setContact({ email: data.email || "", phone: data.phone || "", prefers: data.prefers || "email" }));
    supabase.from("animals").select("*").eq("foster_id", profile.id).order("created_at", { ascending: false }).then(({ data }) => setAnimals(data || []));
  }, [profile]);

  if (!profile) return <main><Header back="/" /><div className="empty">Loading…</div></main>;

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
    const a = await supabase.from("profiles").update({ name: name.trim() }).eq("id", user.id);
    const b = await supabase.from("contacts").update({ email: contact.email.trim() || null, phone: contact.phone.trim() || null, prefers: contact.prefers }).eq("user_id", user.id);
    setSaving(false);
    if (a.error || b.error) return setErr((a.error || b.error).message);
    setSaved(true);
    refresh();
  }

  async function askFoster(v) {
    await supabase.from("profiles").update({ wants_foster: v }).eq("id", user.id);
    refresh();
  }

  async function logout() {
    await supabase.auth.signOut();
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
              {[[animals.length, "Animals"], [cats, "Cats"], [dogs, "Dogs"]].map(([n, l]) => (
                <div key={l}><div style={{ fontSize: 28, fontWeight: 800 }}>{n}</div><div style={{ fontSize: 13, color: "var(--soft)" }}>{l}</div></div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 16, marginTop: 12, fontSize: 13, color: "var(--soft)", justifyContent: "center" }}>
              <span>{byStatus("available")} available</span><span>{byStatus("soon")} available soon</span><span>{byStatus("adopted")} adopted</span>
            </div>

            <h2 style={{ fontSize: 20, fontWeight: 700, marginTop: 32 }}>My animals</h2>
            <div className="tabs" style={{ marginTop: 12 }}>
              {[["all", "All"], ["cat", "Cats"], ["dog", "Dogs"]].map(([k, l]) => (
                <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
              ))}
            </div>
            <div style={{ marginTop: 8 }}>
              {shown.length === 0 && <div className="empty" style={{ padding: "28px 0" }}>Nothing here yet. Tap “Add animal” to post your first one.</div>}
              {shown.map((a) => (
                <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: "1px solid var(--line)" }}>
                  <Link href={`/animal/${a.code}`} style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
                    {a.photos?.[0] ? <img src={a.photos[0]} alt="" style={{ width: 56, height: 56, borderRadius: 8, objectFit: "cover" }} /> : <span style={{ width: 56, height: 56, borderRadius: 8, background: "var(--fill)" }} />}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700 }}>{a.name} <span style={{ color: "var(--soft)", fontWeight: 600, fontSize: 13 }}>· {a.code}</span></div>
                      <div style={{ fontSize: 13, color: "var(--soft)", marginTop: 2 }}>{ageText(a)}</div>
                      <div style={{ marginTop: 6 }}><StatusChip status={a.status} /></div>
                    </div>
                  </Link>
                  <Link className="link" href={`/add?edit=${a.code}`} style={{ fontSize: 14 }}>Edit</Link>
                </div>
              ))}
            </div>
          </>
        )}

        {!foster && (
          <div className="notice" style={{ margin: "28px 0 0" }}>
            {profile.wants_foster ? (
              <>
                <b>Foster request sent.</b> An admin will approve you soon. Then you can add animals.
                <div style={{ marginTop: 10 }}><button className="link" onClick={() => askFoster(false)}>Cancel request</button></div>
              </>
            ) : (
              <>
                <b>Are you one of our fosters?</b> Ask to be added so you can post your animals.
                <div style={{ marginTop: 12 }}><button className="btn" onClick={() => askFoster(true)}>I&apos;m a foster</button></div>
              </>
            )}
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

function AdminFosters({ me }) {
  const [people, setPeople] = useState([]);
  const load = () =>
    supabase.from("profiles").select("*").or("wants_foster.eq.true,is_foster.eq.true").order("created_at").then(({ data }) => setPeople(data || []));
  useEffect(() => { load(); }, []);
  const set = async (id, v) => { await supabase.from("profiles").update({ is_foster: v, wants_foster: v }).eq("id", id); load(); };
  const waiting = people.filter((p) => !p.is_foster);
  const fosters = people.filter((p) => p.is_foster && p.id !== me);
  return (
    <div style={{ marginTop: 36 }}>
      <h2 style={{ fontSize: 20, fontWeight: 700 }}>Fosters <span style={{ fontSize: 13, color: "var(--soft)", fontWeight: 500 }}>Admin</span></h2>
      {waiting.length === 0 && fosters.length === 0 && <div className="hint">No foster requests yet. When someone taps “I’m a foster”, they show up here.</div>}
      {[...waiting, ...fosters].map((p) => (
        <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: "1px solid var(--line)" }}>
          <Avatar src={p.photo_url} name={p.name} size={40} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600 }}>{p.name || "No name"}</div>
            <div style={{ fontSize: 13, color: "var(--soft)" }}>{p.is_foster ? "Foster" : "Wants to foster"}</div>
          </div>
          {p.is_foster ? (
            <button className="btn ghost" style={{ height: 36 }} onClick={() => set(p.id, false)}>Remove</button>
          ) : (
            <>
              <button className="link" style={{ fontSize: 14 }} onClick={() => set(p.id, false)}>Decline</button>
              <button className="btn" style={{ height: 36 }} onClick={() => set(p.id, true)}>Approve</button>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
