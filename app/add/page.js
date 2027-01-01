"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import Header from "@/components/Header";
import PetPhoto from "@/components/PetPhoto";
import VideoTrimmer from "@/components/VideoTrimmer";
import { Avatar, Icon, ProfileLoading, Sheet, Trait } from "@/components/ui";
import { useAuth, canAdd } from "@/lib/auth";
import { CAT_BREEDS, CAT_COLORS, DEFAULT_LOCATIONS, DOG_BREEDS, DOG_COLORS, LOCATIONS, MAX_PERSONALITY, PERSONALITY, STATUS, SWATCH } from "@/lib/pets";
import { isOffline, supabase, uploadPhoto } from "@/lib/supabase";
import { CLIP_SECONDS, deleteClip, openVideo, uploadClip, videoReady } from "@/lib/video";
import { clearDraft, readDraft, writeDraft } from "@/lib/draft";
import { burst } from "@/lib/confetti";
import "./add.css";

const MAX_PHOTOS = 6;
const blank = {
  species: "cat", name: "", sex: "female", ageMode: "approx", ageNum: 8, ageUnit: "weeks", birthday: "",
  breed: "", color: "", good_with: [], spayed: "yes", vaccinated: "yes", personality: [], mom_id: null, description: "", status: "available", photos: [], locations: DEFAULT_LOCATIONS, video_url: null, video_poster: null,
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
  const { user, profile, loading, failed, refresh } = useAuth();
  const [f, setF] = useState(blank);
  const [editing, setEditing] = useState(null); // existing row
  const [sheet, setSheet] = useState(null); // 'breed' | 'color' | 'mom' | 'siblings'
  const [mine, setMine] = useState([]);
  const [siblings, setSiblings] = useState([]);
  const [prevSiblings, setPrevSiblings] = useState([]);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [upBusy, setUpBusy] = useState(0);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(null);
  const [ready, setReady] = useState(false); // the form holds the right pet (or draft)
  const [loadFailed, setLoadFailed] = useState(false);
  const [restored, setRestored] = useState(null); // the draft we brought back
  const [newId, setNewId] = useState(() => crypto.randomUUID()); // picked here, so saving twice can't post a pet twice
  const start = useRef(null); // the form before any changes
  const keptSiblings = useRef(null);
  const saved = useRef(false);
  const [videoOn, setVideoOn] = useState(false);
  const [trim, setTrim] = useState(null); // { file, opened } while picking the best seconds
  const [clip, setClip] = useState(null); // a new video, uploaded when the pet is saved
  const [videoErr, setVideoErr] = useState("");
  const [opening, setOpening] = useState(false);
  useEffect(() => { if (supabase) videoReady().then(setVideoOn); }, []);
  useEffect(() => () => { if (clip) { URL.revokeObjectURL(clip.src); URL.revokeObjectURL(clip.still); } }, [clip]);

  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const isDog = f.species === "dog";

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent("/add" + window.location.search)}`);
  }, [loading, user, router]);

  // Start from a saved pet or a blank form, then put back anything unfinished.
  function begin(form, pet) {
    start.current = form;
    const d = readDraft(user.id, pet?.code, pet?.updated_at);
    setEditing(pet || null);
    setF(d ? { ...form, ...d.f } : form);
    if (d) {
      keptSiblings.current = d.siblings;
      setSiblings(d.siblings);
      if (d.id) setNewId(d.id);
      setRestored(d);
    }
    setReady(true);
  }

  async function load() {
    const p = new URLSearchParams(window.location.search);
    const code = p.get("edit");
    if (!code) return begin(p.get("species") === "dog" ? { ...blank, species: "dog" } : blank);
    setLoadFailed(false);
    const { data } = await supabase.from("animals").select("*").eq("code", code.toUpperCase()).maybeSingle();
    if (!data) return setLoadFailed(true);
    begin({
      ...blank,
      ...Object.fromEntries(Object.entries(data).filter(([k]) => k in blank && data[k] != null)),
      ageMode: data.birthday && !data.birthday_approx ? "birthday" : "approx",
      birthday: data.birthday || "",
      locations: data.locations?.length ? data.locations : DEFAULT_LOCATIONS,
      ...(data.birthday && data.birthday_approx ? approxFrom(data.birthday) : {}),
    }, data);
  }
  useEffect(() => { if (supabase && user) load(); }, [user?.id]);

  // Keep a draft on this device while there are unsaved changes.
  useEffect(() => {
    if (!ready || !user || saved.current) return;
    const same = JSON.stringify(f) === JSON.stringify(start.current) && [...siblings].sort().join() === [...prevSiblings].sort().join();
    if (same) clearDraft(user.id, editing?.code);
    else writeDraft(user.id, editing?.code, { f, siblings, id: newId, base: editing?.updated_at ?? null, video: Boolean(clip) });
  }, [ready, user, f, siblings, prevSiblings, editing, newId, clip]);

  function startOver() {
    keptSiblings.current = null;
    setF(start.current);
    setSiblings(prevSiblings);
    setClip(null);
    setNewId(crypto.randomUUID());
    setTouched(false);
    setRestored(null);
  }

  useEffect(() => {
    if (!supabase || !user) return;
    supabase.from("animals").select("id,code,name,species,photos,litter_id,mom_id,sex").eq("foster_id", user.id).order("created_at", { ascending: false }).then(({ data }) => setMine(data || []));
  }, [user]);

  useEffect(() => {
    if (!editing || !mine.length) return;
    const sib = mine.filter((m) => m.id !== editing.id && editing.litter_id && m.litter_id === editing.litter_id).map((m) => m.id);
    setSiblings(keptSiblings.current || sib);
    setPrevSiblings(sib);
  }, [editing, mine]);

  if (loading || !profile) return <main><Header back="/" /><ProfileLoading failed={failed} retry={refresh} /></main>;
  if (!ready) return <main><Header back="/profile" /><ProfileLoading failed={loadFailed} retry={load} /></main>;
  // Posting a first pet is what makes someone a foster: there's no switch to turn on.
  const firstPet = !canAdd(profile) && (!editing || editing.foster_id === user.id);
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
  async function pickVideo(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setVideoErr("");
    setOpening(true);
    try { setTrim({ file, opened: await openVideo(file) }); }
    catch { setVideoErr("Can't read that video here. Try again from the phone that filmed it."); }
    setOpening(false);
  }
  const dropVideo = () => { setClip(null); setF((s) => ({ ...s, video_url: null, video_poster: null })); };
  const movePhoto = (i) => setF((s) => { const p = [...s.photos]; const [x] = p.splice(i, 1); p.unshift(x); return { ...s, photos: p }; });
  const dropPhoto = (i) => setF((s) => ({ ...s, photos: s.photos.filter((_, j) => j !== i) }));

  // Whatever goes wrong, give the button back so they can try again.
  async function save(e) {
    e.preventDefault();
    try { await savePet(); }
    catch (x) { setErr(problem(x)); }
    setBusy(false);
  }
  const problem = (x) => (isOffline(x) ? "Couldn't reach the site, so this isn't saved yet. Everything you wrote is kept. Check your connection and tap Save again." : x.message);

  async function savePet() {
    setTouched(true);
    if (!f.name.trim()) { document.getElementById("name")?.focus(); return; }
    setBusy(true); setErr("");
    const row = {
      species: f.species, name: f.name.trim(), sex: f.sex, birthday: birthdayFrom(f), birthday_approx: f.ageMode === "approx",
      breed: f.breed || null, color: f.color || null, good_with: f.good_with, spayed: f.spayed, vaccinated: f.vaccinated,
      description: f.description.trim() || null, personality: f.personality, status: f.status, photos: f.photos,
      locations: f.locations.length ? f.locations : DEFAULT_LOCATIONS,
      mom_id: f.mom_id || null,
    };
    let fresh = null;
    if (videoOn) {
      try { fresh = clip && (await uploadClip(user.id, clip)); }
      catch { setBusy(false); return setErr("Couldn't upload the video. Try again, or remove the video to save without it."); }
      Object.assign(row, fresh || { video_url: f.video_url, video_poster: f.video_poster });
    }
    const sibRows = mine.filter((m) => siblings.includes(m.id));
    const litter = siblings.length ? editing?.litter_id || sibRows.find((m) => m.litter_id)?.litter_id || crypto.randomUUID() : null;
    row.litter_id = litter;
    // The database only lets fosters post, so turn that on first (and back off if the pet doesn't save).
    if (firstPet) {
      const { data: me, error } = await supabase.from("profiles").update({ is_foster: true }).eq("id", user.id).select("is_foster");
      if (error || !me?.[0]?.is_foster) { setBusy(false); if (fresh) deleteClip(fresh.video_url, fresh.video_poster); return setErr("Couldn't save that. Please try again."); }
    }
    const update = (id) => supabase.from("animals").update(row).eq("id", id).select().single();
    const send = async () => {
      if (editing) return update(editing.id);
      const r = await supabase.from("animals").insert({ ...row, id: newId, foster_id: user.id }).select().single();
      // An earlier try did get through and only its reply was lost: update that pet.
      return r.error?.code === "23505" && /pkey/.test(r.error.message) ? update(newId) : r;
    };
    let { data, error } = await send();
    // Database not updated for locations yet: save everything else.
    if (error && /locations/.test(error.message)) {
      delete row.locations;
      ({ data, error } = await send());
    }
    if (error && firstPet && !isOffline(error)) await supabase.from("profiles").update({ is_foster: false }).eq("id", user.id);
    setBusy(false);
    if (error) { if (fresh && !isOffline(error)) deleteClip(fresh.video_url, fresh.video_poster); return setErr(problem(error)); }
    saved.current = true;
    clearDraft(user.id, editing?.code);
    if (videoOn && editing?.video_url && editing.video_url !== row.video_url) deleteClip(editing.video_url, editing.video_poster);
    if (firstPet) refresh();
    if (litter && siblings.length) await supabase.from("animals").update({ litter_id: litter }).in("id", siblings);
    const dropped = prevSiblings.filter((id) => !siblings.includes(id));
    if (dropped.length) await supabase.from("animals").update({ litter_id: null }).in("id", dropped);
    sessionStorage.setItem("toast", editing ? `${data.name} saved` : `${data.name} is posted · ID ${data.code}`);
    // Celebrate right on the Save button, then move on once the pop has been seen.
    const btn = document.querySelector('button[form="addf"]')?.getBoundingClientRect();
    if (btn && burst(btn.left + btn.width / 2, btn.top + btn.height / 2, { up: true, spread: Math.min(300, window.innerWidth * 0.6) }).length) await new Promise((r) => setTimeout(r, 1100));
    // Saving shouldn't leave the form in the back history: Back from the
    // profile should go where the person was before (listing, My animals…).
    const fromProfile = editing && new URLSearchParams(window.location.search).get("from") === "animal";
    if (fromProfile && window.history.length > 1) router.back();
    else router.replace(`/animal/${data.code}`);
  }

  async function remove() {
    if (!editing || !window.confirm(`Delete ${editing.name}? This can't be undone.`)) return;
    const { error } = await supabase.from("animals").delete().eq("id", editing.id);
    if (error) return setErr(error.message);
    clearDraft(user.id, editing.code);
    router.replace("/profile");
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
        {restored && (
          <div className="notice" style={{ margin: "12px 0 0" }}>
            <b>We kept what you wrote.</b> It isn&apos;t saved yet.{restored.video && " Please add the video again."}{" "}
            <button type="button" className="link" onClick={startOver}>Start over</button>
          </div>
        )}
        {firstPet && !editing && <p className="hint">Once you post, people can see the email and phone on your profile when they tap Message.</p>}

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

        {videoOn && (
          <div className="field">
            <span className="lbl">Video <span className="opt">Optional · {CLIP_SECONDS} seconds, no sound</span></span>
            <div className="vrow">
              {clip || f.video_url ? (
                <>
                  <div className="pslot filled vslot">
                    <video key={clip?.src || f.video_url} src={clip?.src || f.video_url} poster={clip?.still || f.video_poster || undefined} muted loop playsInline autoPlay />
                    <button type="button" className="mini x" onClick={dropVideo} aria-label="Remove video">{Icon.x(14)}</button>
                  </div>
                  <p className="hint">Shows right after the cover photo.</p>
                </>
              ) : (
                <>
                  <label className="pslot add-slot vslot">
                    <span className="sil"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="12" height="12" rx="2.5" /><path d="M15 11l6-3.5v9L15 13z" /></svg></span>
                    <span className="addp">{opening ? "Opening…" : "Add video"}</span>
                    <input type="file" accept="video/*" onChange={pickVideo} disabled={opening} className="sr" />
                  </label>
                  <p className="hint">Any length works. You choose the best {CLIP_SECONDS} seconds.</p>
                </>
              )}
            </div>
            {videoErr && <div className="err" role="alert">{videoErr}</div>}
          </div>
        )}

        <div className="field">
          <span className="lbl">Kitten or puppy <span className="opt">Any age</span></span>
          <div className="species">
            {[["cat", "Kitten", Icon.cat(30)], ["dog", "Puppy", Icon.dog(30)]].map(([v, l, ic]) => (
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

        <div className="field">
          <span className="lbl">Family <span className="opt">Optional</span></span>
          {(() => {
            const others = mine.filter((m) => m.id !== editing?.id);
            const mom = mine.find((m) => m.id === f.mom_id);
            const sibs = mine.filter((m) => siblings.includes(m.id));
            if (!others.length) return <div className="hint" style={{ marginTop: 0 }}>Once you add more animals, you can link a mom and siblings here.</div>;
            return (
              <div className="fam">
                <button type="button" className="inp pick" onClick={() => setSheet("mom")}>
                  <span style={{ color: "var(--soft)" }}>{mom ? "Change mom" : "Choose mom"}</span>{Icon.chevron()}
                </button>
                <button type="button" className="inp pick" onClick={() => setSheet("siblings")}>
                  <span style={{ color: "var(--soft)" }}>{sibs.length ? "Add more siblings" : "Choose siblings"}</span>{Icon.chevron()}
                </button>
                {(mom || sibs.length > 0) && (
                  <div className="linked">
                    {mom && <span className="lchip"><b>Mom</b> {mom.name}<button type="button" onClick={() => set("mom_id", null)} aria-label={`Unlink mom ${mom.name}`}>{Icon.x(12)}</button></span>}
                    {sibs.map((x) => (
                      <span key={x.id} className="lchip"><b>Sibling</b> {x.name}<button type="button" onClick={() => setSiblings((s) => s.filter((id) => id !== x.id))} aria-label={`Unlink ${x.name}`}>{Icon.x(12)}</button></span>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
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
          <span className="lbl">Where to meet<span className="opt">Pick all that apply</span></span>
          <div className="seg">
            {LOCATIONS.map((l) => {
              const on = f.locations.includes(l.key);
              return (
                <button type="button" key={l.key} className={"chip" + (on ? " on" : "")} aria-pressed={on}
                  onClick={() => set("locations", on ? f.locations.filter((x) => x !== l.key) : [...f.locations, l.key])}>
                  {l.name}{l.appointment && <span style={{ fontWeight: 400, opacity: 0.7 }}>· appt</span>}
                </button>
              );
            })}
          </div>
          {f.locations.includes("torrance") && <div className="hint">Torrance is by appointment. People will message you to set up a time.</div>}
        </div>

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

      {trim && (
        <VideoTrimmer
          {...trim}
          onClose={() => setTrim(null)}
          onFail={(m) => { setTrim(null); setVideoErr(m); }}
          onDone={(c) => { setTrim(null); setClip({ ...c, src: URL.createObjectURL(c.video), still: URL.createObjectURL(c.poster) }); }}
        />
      )}
      {sheet === "breed" && <BreedSheet options={breeds} value={f.breed} onPick={(v) => { set("breed", v); setSheet(null); }} onClose={() => setSheet(null)} />}
      {(sheet === "mom" || sheet === "siblings") && (
        <Sheet
          title={sheet === "mom" ? "Mom" : "Siblings"}
          onClose={() => setSheet(null)}
          footer={sheet === "siblings" ? <button className="btn block" onClick={() => setSheet(null)}>Done{siblings.length ? ` · ${siblings.length} picked` : ""}</button> : null}
        >
          <div className="blist">
            {sheet === "mom" && f.mom_id && <button type="button" onClick={() => { set("mom_id", null); setSheet(null); }}><span style={{ color: "var(--soft)" }}>No mom linked</span></button>}
            {mine.filter((m) => m.id !== editing?.id && (sheet === "mom" ? !siblings.includes(m.id) : m.id !== f.mom_id)).map((m) => {
              const on = sheet === "mom" ? f.mom_id === m.id : siblings.includes(m.id);
              return (
                <button type="button" key={m.id} onClick={() => {
                  if (sheet === "mom") { set("mom_id", m.id); setSheet(null); }
                  else setSiblings((s) => (on ? s.filter((x) => x !== m.id) : [...s, m.id]));
                }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    {m.photos?.[0] ? <PetPhoto src={m.photos[0]} style={{ width: 40, height: 40, borderRadius: 8, objectFit: "cover" }} /> : <span style={{ width: 40, height: 40, borderRadius: 8, border: "1px solid var(--line)" }} />}
                    <span><b>{m.name}</b> <span style={{ color: "var(--soft)", fontSize: 13 }}>· {m.code}</span></span>
                  </span>
                  {on && Icon.check(18)}
                </button>
              );
            })}
          </div>
        </Sheet>
      )}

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
