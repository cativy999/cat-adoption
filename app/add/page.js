"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Header from "@/components/Header";
import { Avatar, Icon, Sheet, Trait } from "@/components/ui";
import { useAuth, canAdd } from "@/lib/auth";
import { CAT_BREEDS, CAT_COLORS, DOG_BREEDS, DOG_COLORS, MAX_PERSONALITY, PERSONALITY, STATUS, SWATCH } from "@/lib/pets";
import { supabase, uploadPhoto } from "@/lib/supabase";
import "./add.css";

const MAX_PHOTOS = 6;
const blank = {
  species: "cat", name: "", sex: "female", ageMode: "approx", ageNum: 8, ageUnit: "weeks", birthday: "",
  breed: "", color: "", good_with: [], spayed: "yes", vaccinated: "yes", personality: [], description: "", status: "available", photos: [],
};

function birthdayFrom(f) {
  if (f.ageMode === "birthday") return f.birthday || null;
  const d = new Date();
  const n = Number(f.ageNum) || 0;
  if (f.ageUnit === "weeks") d.setDate(d.getDate() - n * 7);
  else if (f.ageUnit === "months") d.setMonth(d.getMonth() - n);
  else d.setFullYear(d.getFullYear() - n);
  return d.toISOString().slice(0, 10);
}

function approxFrom(birthday) {
  const days = (Date.now() - new Date(birthday + "T00:00:00")) / 864e5;
  if (days < 7 * 10) return { ageNum: Math.max(1, Math.round(days / 7)), ageUnit: "weeks" };
  if (days < 365 * 2) return { ageNum: Math.max(1, Math.round(days / 30.44)), ageUnit: "months" };
  return { ageNum: Math.round(days / 365.25), ageUnit: "years" };
}

export default function AddAnimal() {
  const router = useRouter();
  const { user, profile, loading, refresh } = useAuth();
  const [fErr, setFErr] = useState("");
  const [f, setF] = useState(blank);
  const [editing, setEditing] = useState(null); // existing row
  const [sheet, setSheet] = useState(null); // 'breed' | 'color'
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [upBusy, setUpBusy] = useState(0);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(null);

  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const isDog = f.species === "dog";

  useEffect(() => {
    if (!loading && !user) router.replace("/login?next=/add");
  }, [loading, user, router]);

  useEffect(() => {
    if (!supabase) return;
    const p = new URLSearchParams(window.location.search);
    const code = p.get("edit");
    if (p.get("species") === "dog") set("species", "dog");
    if (!code) return;
    supabase.from("animals").select("*").eq("code", code.toUpperCase()).maybeSingle().then(({ data }) => {
      if (!data) return;
      setEditing(data);
      setF({
        ...blank,
        ...Object.fromEntries(Object.entries(data).filter(([k]) => k in blank && data[k] != null)),
        ageMode: data.birthday && !data.birthday_approx ? "birthday" : "approx",
        birthday: data.birthday || "",
        ...(data.birthday && data.birthday_approx ? approxFrom(data.birthday) : {}),
      });
    });
  }, []);

  if (loading || !profile) return <main><Header back="/" /><div className="empty">Loading…</div></main>;
  if (!canAdd(profile))
    return (
      <main>
        <Header back="/" />
        <div className="narrow" style={{ paddingTop: 40, textAlign: "center" }}>
          <h1 style={{ fontSize: 24 }}>Only fosters can add animals</h1>
          <p style={{ color: "var(--soft)", lineHeight: 1.5 }}>Are you one of our fosters? Tap below and you can post right away.</p>
          <button className="btn" style={{ marginTop: 12 }} onClick={async () => {
            setFErr("");
            const { data, error } = await supabase.from("profiles").update({ is_foster: true }).eq("id", user.id).select("is_foster");
            if (error) return setFErr(error.message);
            if (!data?.length || !data[0].is_foster) return setFErr("The database still has the old approval rule. Run the latest supabase-schema.sql in Supabase, then try again.");
            refresh();
          }}>I&apos;m a foster</button>
          {fErr && <div className="err" role="alert">{fErr}</div>}
        </div>
      </main>
    );

  const nameBad = touched && !f.name.trim();
  const approxDate = birthdayFrom(f);

  async function addPhotos(e) {
    const files = [...(e.target.files || [])].slice(0, MAX_PHOTOS - f.photos.length);
    e.target.value = "";
    setErr("");
    setUpBusy(files.length);
    for (const file of files) {
      try {
        const url = await uploadPhoto(user.id, file);
        setF((s) => ({ ...s, photos: [...s.photos, url] }));
      } catch (e) { setErr("Photo upload failed: " + e.message); }
      setUpBusy((n) => n - 1);
    }
  }
  const movePhoto = (i) => setF((s) => { const p = [...s.photos]; const [x] = p.splice(i, 1); p.unshift(x); return { ...s, photos: p }; });
  const dropPhoto = (i) => setF((s) => ({ ...s, photos: s.photos.filter((_, j) => j !== i) }));

  async function save(e) {
    e.preventDefault();
    setTouched(true);
    if (!f.name.trim()) { document.getElementById("name")?.focus(); return; }
    setBusy(true); setErr("");
    const row = {
      species: f.species, name: f.name.trim(), sex: f.sex, birthday: birthdayFrom(f), birthday_approx: f.ageMode === "approx",
      breed: f.breed || null, color: f.color || null, good_with: f.good_with, spayed: f.spayed, vaccinated: f.vaccinated,
      description: f.description.trim() || null, personality: f.personality, status: f.status, photos: f.photos,
    };
    const q = editing
      ? supabase.from("animals").update(row).eq("id", editing.id).select().single()
      : supabase.from("animals").insert({ ...row, foster_id: user.id }).select().single();
    const { data, error } = await q;
    setBusy(false);
    if (error) return setErr(error.message);
    setDone(data);
    window.scrollTo(0, 0);
  }

  async function remove() {
    if (!editing || !window.confirm(`Delete ${editing.name}? This can't be undone.`)) return;
    const { error } = await supabase.from("animals").delete().eq("id", editing.id);
    if (error) return setErr(error.message);
    router.push("/profile");
  }

  if (done)
    return (
      <main>
        <Header back="/" />
        <div className="narrow" style={{ paddingTop: 48, textAlign: "center" }}>
          {done.photos?.[0] && <img src={done.photos[0]} alt="" style={{ width: 120, height: 120, borderRadius: 16, objectFit: "cover", margin: "0 auto" }} />}
          <h1 style={{ fontSize: 28, marginTop: 20 }}>{done.name} is {editing ? "updated" : "posted"}</h1>
          <p style={{ color: "var(--soft)", marginTop: 8 }}>Pet ID</p>
          <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: "0.04em" }}>{done.code}</div>
          <p style={{ color: "var(--soft)", fontSize: 14, lineHeight: 1.5 }}>Write this ID on the cage card at PetSmart so people can look {done.name} up.</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 24 }}>
            <Link className="btn block" href={`/animal/${done.code}`}>See {done.name}&apos;s page</Link>
            <button className="btn block ghost" onClick={() => { setDone(null); setEditing(null); setF({ ...blank, species: f.species }); setTouched(false); router.replace("/add"); }}>Add another</button>
          </div>
        </div>
      </main>
    );

  const breeds = isDog ? DOG_BREEDS : CAT_BREEDS;
  const colors = isDog ? DOG_COLORS : CAT_COLORS;
  const yn = (k) => (
    <div className="seg">
      {[["yes", "Yes", Icon.check()], ["no", "No", Icon.x()], ["unsure", "Not sure", Icon.q()]].map(([v, l, ic]) => (
        <button type="button" key={v} className={"chip" + (f[k] === v ? " on" : "")} onClick={() => set(k, v)}>{ic}{l}</button>
      ))}
    </div>
  );

  return (
    <main className="add">
      <Header back="/profile" line title={editing ? `Edit ${editing.name}` : "Add an animal"} />
      <form id="addf" onSubmit={save} className="narrow add-form" noValidate>
        <div className="adding-as">
          <Avatar src={profile.photo_url} name={profile.name} size={28} />
          <span>{editing ? "Editing" : "Adding"} as <b>{profile.name}</b> · {profile.is_admin ? "Foster · Admin" : "Foster"}</span>
        </div>

        <div className="field">
          <span className="lbl">Photos <span className="opt">First photo is the cover · up to {MAX_PHOTOS}</span></span>
          <div className="photos">
            {f.photos.map((p, i) => (
              <div key={p} className="pslot filled">
                <img src={p} alt={`Photo ${i + 1}`} />
                {i === 0 ? <span className="cover">Cover</span> : <button type="button" className="mini l" onClick={() => movePhoto(i)}>Make cover</button>}
                <button type="button" className="mini x" onClick={() => dropPhoto(i)} aria-label="Remove photo">{Icon.x(14)}</button>
              </div>
            ))}
            {Array.from({ length: upBusy }).map((_, i) => <div key={"u" + i} className="pslot"><span className="hint">Uploading…</span></div>)}
            {f.photos.length + upBusy < MAX_PHOTOS && (
              <label className="pslot add-slot">
                <span className="sil">{isDog ? Icon.dog(56) : Icon.cat(56)}</span>
                <span className="addp">{Icon.camera(18)} Add photos</span>
                <input type="file" accept="image/*" multiple onChange={addPhotos} className="sr" />
              </label>
            )}
          </div>
        </div>

        <div className="field">
          <span className="lbl">Species</span>
          <div className="species">
            {[["cat", "Cat", Icon.cat(30)], ["dog", "Dog", Icon.dog(30)]].map(([v, l, ic]) => (
              <button type="button" key={v} className={f.species === v ? "on" : ""} onClick={() => setF((s) => ({ ...s, species: v, breed: s.species === v ? s.breed : "", color: s.species === v ? s.color : "" }))}>{ic}{l}</button>
            ))}
          </div>
        </div>

        <label className="field">
          <span className="lbl">Name</span>
          <input id="name" className={"inp" + (nameBad ? " bad" : "")} value={f.name} onChange={(e) => set("name", e.target.value)} onBlur={() => setTouched(true)} maxLength={40} placeholder={isDog ? "e.g. Pepper" : "e.g. Biscuit"} />
          {nameBad && <div className="err">Add a name so people can find them.</div>}
        </label>

        <div className="field">
          <span className="lbl">Sex</span>
          <div className="seg">
            {[["female", "Female"], ["male", "Male"], ["unknown", "Not sure"]].map(([v, l]) => (
              <button type="button" key={v} className={"chip" + (f.sex === v ? " on" : "")} onClick={() => set("sex", v)}>{l}</button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="lbl">Age</span>
          <div className="tabs" style={{ maxWidth: 320 }}>
            <button type="button" className={f.ageMode === "approx" ? "on" : ""} onClick={() => set("ageMode", "approx")}>About how old</button>
            <button type="button" className={f.ageMode === "birthday" ? "on" : ""} onClick={() => set("ageMode", "birthday")}>Birthday</button>
          </div>
          {f.ageMode === "approx" ? (
            <>
              <div className="stepper">
                <button type="button" className="icon" onClick={() => set("ageNum", Math.max(1, Number(f.ageNum) - 1))} aria-label="Less">{Icon.minus()}</button>
                <input className="inp" inputMode="numeric" value={f.ageNum} onChange={(e) => set("ageNum", e.target.value.replace(/\D/g, "").slice(0, 2))} aria-label="Age number" />
                <button type="button" className="icon" onClick={() => set("ageNum", Number(f.ageNum) + 1)} aria-label="More">{Icon.plus()}</button>
                <div className="seg" style={{ marginLeft: 8 }}>
                  {["weeks", "months", "years"].map((u) => (
                    <button type="button" key={u} className={"chip" + (f.ageUnit === u ? " on" : "")} onClick={() => set("ageUnit", u)}>{u}</button>
                  ))}
                </div>
              </div>
              <div className="hint">Saved as born around {new Date(approxDate + "T00:00:00").toLocaleDateString("en-US", { month: "short", year: "numeric" })}. The age updates by itself.</div>
            </>
          ) : (
            <input className="inp" type="date" style={{ marginTop: 10, maxWidth: 240 }} value={f.birthday} max={new Date().toISOString().slice(0, 10)} onChange={(e) => set("birthday", e.target.value)} />
          )}
        </div>

        <div className="field">
          <span className="lbl">Breed</span>
          <button type="button" className="inp pick" onClick={() => setSheet("breed")}>
            <span style={{ color: f.breed ? "inherit" : "var(--soft)" }}>{f.breed || "Choose breed"}</span>{Icon.chevron()}
          </button>
        </div>

        <div className="field">
          <span className="lbl">Color</span>
          <button type="button" className="inp pick" onClick={() => setSheet("color")}>
            <span style={{ display: "flex", alignItems: "center", gap: 8, color: f.color ? "inherit" : "var(--soft)" }}>
              {f.color && <i className="dot" style={{ background: SWATCH[f.color], width: 20, height: 20 }} />}{f.color || "Choose color"}
            </span>{Icon.chevron()}
          </button>
        </div>

        <div className="field">
          <span className="lbl">Gets along with</span>
          <div className="good">
            {[["cats", Icon.cat(30)], ["dogs", Icon.dog(30)], ["kids", Icon.kid(30)]].map(([v, ic]) => {
              const on = f.good_with.includes(v);
              return (
                <button type="button" key={v} className={on ? "on" : ""} aria-pressed={on} onClick={() => set("good_with", on ? f.good_with.filter((x) => x !== v) : [...f.good_with, v])}>
                  <span className="circ">{ic}</span>{v[0].toUpperCase() + v.slice(1)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="field"><span className="lbl">{isDog || f.sex === "male" ? "Neutered / spayed" : "Spayed"}</span>{yn("spayed")}</div>
        <div className="field"><span className="lbl">Vaccinated</span>{yn("vaccinated")}</div>

        <div className="field">
          <span className="lbl">Personality <span className="opt">Pick up to {MAX_PERSONALITY}</span></span>
          <div className="seg">
            {PERSONALITY.map((t) => {
              const on = f.personality.includes(t);
              const full = !on && f.personality.length >= MAX_PERSONALITY;
              return (
                <span key={t} style={full ? { opacity: 0.4 } : null}>
                  <Trait t={t} on={on} onClick={() => !full && set("personality", on ? f.personality.filter((x) => x !== t) : [...f.personality, t])} />
                </span>
              );
            })}
          </div>
        </div>

        <label className="field">
          <span className="lbl">About {f.name.trim() || (isDog ? "this dog" : "this cat")}</span>
          <textarea className="inp" value={f.description} onChange={(e) => set("description", e.target.value)} maxLength={1500} placeholder="Personality, favorite toys, what kind of home would suit them…" />
        </label>

        <div className="field">
          <span className="lbl">Status</span>
          <div className="seg">
            {Object.entries(STATUS).map(([v, l]) => (
              <button type="button" key={v} className={"chip" + (f.status === v ? " on" : "")} onClick={() => set("status", v)}>{l}</button>
            ))}
          </div>
        </div>

        {err && <div className="err" role="alert" style={{ marginTop: 20 }}>{err}</div>}
        {editing && <button type="button" className="link" style={{ marginTop: 32, color: "var(--red)" }} onClick={remove}>Delete {editing.name}</button>}
        <div style={{ height: 40 }} />
      </form>

      <div className="bar">
        <div style={{ maxWidth: 640, margin: "0 auto" }}>
          <button className="btn block" form="addf" disabled={busy || upBusy > 0}>{busy ? "Saving…" : editing ? "Save changes" : isDog ? "Save dog" : "Save cat"}</button>
        </div>
      </div>

      {sheet === "breed" && <BreedSheet options={breeds} value={f.breed} onPick={(v) => { set("breed", v); setSheet(null); }} onClose={() => setSheet(null)} />}
      {sheet === "color" && (
        <Sheet title="Color" onClose={() => setSheet(null)}>
          <div className="swatches">
            {colors.map((c) => (
              <button type="button" key={c} className={f.color === c ? "on" : ""} onClick={() => { set("color", c); setSheet(null); }}>
                <i style={{ background: SWATCH[c] }} />{c}
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </main>
  );
}

function BreedSheet({ options, value, onPick, onClose }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => options.filter((o) => o.toLowerCase().includes(q.trim().toLowerCase())), [q, options]);
  const exact = options.some((o) => o.toLowerCase() === q.trim().toLowerCase());
  return (
    <Sheet title="Breed" onClose={onClose}>
      <div style={{ position: "relative", marginTop: 8 }}>
        <span style={{ position: "absolute", left: 14, top: 15, color: "var(--soft)" }}>{Icon.search()}</span>
        <input className="inp" style={{ paddingLeft: 40 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search breeds" autoFocus />
      </div>
      <div className="blist">
        {list.map((o) => (
          <button type="button" key={o} onClick={() => onPick(o)}>{o}{value === o && Icon.check(18)}</button>
        ))}
        {q.trim() && !exact && <button type="button" onClick={() => onPick(q.trim())}><span>Use “<b>{q.trim()}</b>”</span>{Icon.plus(18)}</button>}
      </div>
    </Sheet>
  );
}
