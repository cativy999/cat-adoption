"use client";
import Link from "next/link";
import AdoptedCorner from "@/components/AdoptedCorner";
import PetPhoto from "@/components/PetPhoto";
import PetVideo, { PAUSE, PLAY, startPaused } from "@/components/PetVideo";
import TransferPet from "@/components/TransferPet";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Header from "@/components/Header";
import QrModal, { QR_ICON, SITE } from "@/components/QrModal";
import { EYE } from "@/components/AnimalCard";
import { Avatar, CareIcon, Icon, Sheet, StatusChip, Trait } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { ageText, categoryOf, isYoung, sexText, timeAgo, dateShort, ynText, locationsOf, MEET_HOURS, SWATCH, FEES } from "@/lib/pets";
import { supabase } from "@/lib/supabase";
import { getContact } from "@/lib/contact";
import { KITTEN_KIT } from "@/lib/kits";
import { COORDINATOR, usesCoordinator } from "@/lib/coordinator";
import posthog from "posthog-js";
import "../animal.css";

const NAV = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 3L3 10.5l7.5 3 3 7.5z" /></svg>
);
const HEART = (filled, size = 22) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "#e0245e" : "none"} stroke={filled ? "#e0245e" : "currentColor"} strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20.5s-7.6-4.7-9.4-9.4C1.2 7.5 3.4 4 7 4c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.6 0 5.8 3.5 4.4 7.1-1.8 4.7-9.4 9.4-9.4 9.4z" />
  </svg>
);

// Same soft floating hearts as the home page, just more of them.
const SOFTHEART = (size, color) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true">
    <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 5.3 3.1 1.7-1.9 3.2-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" />
  </svg>
);
const BURST = [
  { x: 50, d: 0, s: 64, r: -4, dx: 6, c: "#f48fb1" },
  { x: 30, d: 0.15, s: 26, r: -14, dx: -10, c: "#f8bbd0" },
  { x: 68, d: 0.25, s: 32, r: 12, dx: 8, c: "#f48fb1" },
  { x: 42, d: 0.4, s: 18, r: 8, dx: -6, c: "#fce4ec" },
  { x: 60, d: 0.55, s: 22, r: -10, dx: 10, c: "#f8bbd0" },
  { x: 22, d: 0.7, s: 16, r: 10, dx: 4, c: "#f48fb1" },
  { x: 78, d: 0.8, s: 18, r: -8, dx: -8, c: "#fce4ec" },
];

export default function AnimalPage() {
  const { code } = useParams();
  const CODE = String(code).toUpperCase();
  const { user, profile } = useAuth();
  const [a, setA] = useState(undefined);
  const [comments, setComments] = useState([]);
  const [photo, setPhoto] = useState(0);
  // Photos load one at a time: every one reached so far, plus the next as soon as the
  // furthest one is in, so it's ready before the swipe.
  const [seen, setSeen] = useState(0);
  const [loaded, setLoaded] = useState({});
  const wanted = (i) => i <= seen || (i === seen + 1 && loaded[seen]);
  const photoDone = (i) => setLoaded((l) => ({ ...l, [i]: true }));
  const [paused, setPaused] = useState(false);
  useEffect(() => { setPaused(startPaused()); }, []);
  const [contact, setContact] = useState(null);
  const [shared, setShared] = useState(false);
  const [copied, setCopied] = useState(false);
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [burst, setBurst] = useState(0);
  const [place, setPlace] = useState(null);
  const [qr, setQr] = useState(false);
  const [views, setViews] = useState(null);
  const [shares, setShares] = useState(0);
  const [toast, setToast] = useState("");
  const [adopting, setAdopting] = useState(false);
  const [popCorner, setPopCorner] = useState(false);
  // Fosters mark a pet adopted (or back to available) in one tap.
  async function setAdopted(yes) {
    setAdopting(true);
    const status = yes ? "adopted" : "available";
    const { error } = await supabase.from("animals").update({ status }).eq("id", a.id);
    setAdopting(false);
    setTimeout(() => setToast(""), 2400);
    if (error) { setToast("Couldn't save. Try again."); return; }
    setA((x) => ({ ...x, status }));
    if (yes) {
      // Bring the photo into view so they see the badge pop in at the corner.
      const g = gal.current?.getBoundingClientRect();
      if (g && g.bottom < 80) window.scrollTo({ top: 0, behavior: "smooth" });
      setPopCorner(true);
    }
    setToast(yes ? `${a.name} is adopted!` : `${a.name} is available again`);
  }
  useEffect(() => { const t = sessionStorage.getItem("toast"); if (t) { setToast(t); sessionStorage.removeItem("toast"); } }, []);
  const [family, setFamily] = useState({ mom: null, siblings: [], babies: [] });
  const lastTap = useRef(0);
  const closeQr = useCallback(() => setQr(false), []);
  const gal = useRef(null);

  useEffect(() => {
    if (!supabase) { setA(null); return; }
    supabase
      .from("animals")
      .select("*, foster:profiles!animals_foster_id_fkey(id,name,photo_url)")
      .eq("code", CODE)
      .maybeSingle()
      .then(({ data }) => setA(data));
  }, [CODE]);

  const loadComments = useCallback(async () => {
    if (!a) return;
    const { data } = await supabase
      .from("comments")
      .select("*, author:profiles!comments_user_id_fkey(id,name,photo_url,is_foster,is_admin)")
      .eq("animal_id", a.id)
      .order("created_at", { ascending: true });
    setComments(data || []);
  }, [a]);
  useEffect(() => { loadComments(); }, [loadComments]);

  useEffect(() => {
    if (!a) return;
    const cols = "id,code,name,photos,status";
    const ors = [a.litter_id && `litter_id.eq.${a.litter_id}`, a.mom_id && `mom_id.eq.${a.mom_id}`].filter(Boolean).join(",");
    Promise.all([
      a.mom_id ? supabase.from("animals").select(cols).eq("id", a.mom_id).maybeSingle() : { data: null },
      ors ? supabase.from("animals").select(cols).or(ors).neq("id", a.id) : { data: [] },
      supabase.from("animals").select(cols).eq("mom_id", a.id),
    ]).then(([m, sib, kids]) => setFamily({ mom: m.data, siblings: (sib.data || []).filter((x) => x.id !== a.mom_id), babies: kids.data || [] }));
  }, [a]);

  useEffect(() => {
    if (!a) return;
    supabase.from("likes").select("user_id", { count: "exact" }).eq("animal_id", a.id).then(({ data, count }) => {
      setLikes(count ?? data?.length ?? 0);
      setLiked(Boolean(user && data?.some((r) => r.user_id === user.id)));
    });
  }, [a, user]);

  // Count each visitor once per pet (the database ignores repeat visits and fosters).
  useEffect(() => {
    if (!a) return;
    let id = localStorage.getItem("viewer-id");
    if (!id) { id = crypto.randomUUID(); localStorage.setItem("viewer-id", id); }
    const show = (n) => n != null && setViews(Number(n));
    const read = () => supabase.from("animal_stats").select("views").eq("animal_id", a.id).maybeSingle().then(({ data }) => show(data?.views));
    if (localStorage.getItem("no-count")) { read(); return; }
    supabase.rpc("record_view", { p_animal: a.id, p_viewer: id }).then((r) => (r.error ? read() : show(r.data)));
  }, [a]);

  // Asked for on its own, so the page still works before the shares column exists.
  useEffect(() => {
    if (!a) return;
    supabase.from("animal_stats").select("shares").eq("animal_id", a.id).maybeSingle().then(({ data }) => setShares(Number(data?.shares) || 0));
  }, [a]);

  if (a === undefined) return <main><Header back="/" /><div className="empty">Loading…</div></main>;
  if (a === null)
    return (
      <main>
        <Header back="/" />
        <div className="empty">No pet with ID {CODE}.<br /><Link className="link" href="/" style={{ display: "inline-block", marginTop: 12 }}>Back to home</Link></div>
      </main>
    );

  const photos = a.photos?.length ? a.photos : [null];
  // The cover photo stays first and the video, if there is one, comes right after it.
  const slides = photos.map((p) => ({ photo: p }));
  if (a.video_url) slides.splice(1, 0, { video: a.video_url, photo: a.video_poster });
  const goTo = (i) => gal.current.scrollTo({ left: i * gal.current.clientWidth, behavior: "smooth" });
  const fosterName = a.foster?.name || "our foster";
  // Only the person who posted this pet can mark it adopted. Admins can still use Edit.
  const isCreator = Boolean(user && a.foster_id === user.id);
  const canEdit = isCreator || Boolean(user && profile?.is_admin);
  const loginHref = `/login?next=/animal/${a.code}`;
  const apptLocs = locationsOf(a).filter((l) => l.appointment);

  // Conversion tracking for the admin page: Ask tap, then Text / Email tap.
  // Text / Email links are ph-no-capture so PostHog autocapture does not count the same tap twice.
  const track = (event, extra) => { try { posthog.capture(event, { pet: a.code, species: a.species, ...extra }); } catch {} };

  async function openMessage() {
    track("message_click", { logged_in: Boolean(user) });
    setContact(await getContact(a.foster_id));
  }

  async function share() {
    // ?via=share lets PostHog tell apart visits that came from a shared link.
    const url = `${window.location.origin}/animal/${a.code}?via=share`;
    try {
      if (navigator.share) await navigator.share({ title: `${a.name} · ${a.code}`, url });
      else { await navigator.clipboard.writeText(url); setShared(true); setTimeout(() => setShared(false), 2000); }
    } catch { return; } // closing the share menu isn't a share
    if (localStorage.getItem("no-count")) return;
    track("pet_share");
    // Counted once per person per pet, like views.
    const { data, error } = await supabase.rpc("record_share", { p_animal: a.id, p_sharer: localStorage.getItem("viewer-id") });
    if (!error && data != null) setShares(Number(data));
  }

  async function toggleLike(force) {
    if (!user) { window.location.href = loginHref; return; }
    const next = force === true ? true : !liked;
    if (next === liked) return;
    setLiked(next);
    setLikes((n) => n + (next ? 1 : -1));
    const q = next
      ? supabase.from("likes").insert({ animal_id: a.id, user_id: user.id })
      : supabase.from("likes").delete().eq("animal_id", a.id).eq("user_id", user.id);
    const { error } = await q;
    if (error) { setLiked(!next); setLikes((n) => n + (next ? -1 : 1)); }
  }

  function onGalScroll(e) {
    const n = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth);
    setPhoto(n);
    setSeen((s) => Math.max(s, n));
  }

  function onPhotoTap() {
    const now = Date.now();
    if (now - lastTap.current < 320) {
      setBurst((b) => b + 1);
      toggleLike(true);
      lastTap.current = 0;
    } else lastTap.current = now;
  }

  const fee = FEES[a.species];
  const facts = [
    ["Sex", sexText(a.sex)],
    ["Age", ageText(a)],
    ["Breed", a.breed || "Not sure"],
    ["Color", a.color ? <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i className="dot" style={{ background: SWATCH[a.color] || "#ccc" }} />{a.color}</span> : "—"],
    ["Spayed / neutered", ynText(a.spayed)],
    ["Vaccinated", ynText(a.vaccinated)],
  ];

  const AskBtn = () => (
    <button className="btn block ask-btn" onClick={openMessage}><span>Ask about {a.name}</span></button>
  );

  // The text and the email open with the same message, addressed to whoever will read it.
  const allAppt = apptLocs.length > 0 && apptLocs.length === locationsOf(a).length;
  const starter = (to) => `Hi ${to || "there"}! I'm interested in ${a.name} (${a.code}).${allAppt ? ` Could we set up a time at ${apptLocs[0].name}?` : ""}`;
  const petUrl = `${SITE}/animal/${a.code}`;

  return (
    <main className="animal">
      <Header back={`/list/${categoryOf(a).slug}`} backOnly />
      <div className="a-layout">
        <section className="a-media">
          <div className="gal-wrap">
          <div className="gal" ref={gal} onClick={onPhotoTap} onScroll={onGalScroll}>
            {slides.map(({ photo: p, video }, i) => (
              <div className="slide" key={i}>{video ? (
                <PetVideo src={video} poster={p} name={a.name} show={wanted(i)} playing={photo === i && !paused} onStill={() => photoDone(i)} onBlocked={() => setPaused(true)} />
              ) : p && wanted(i) ? <img src={p} alt={`${a.name} photo ${i + 1}`} onLoad={() => photoDone(i)} onError={() => photoDone(i)} /> : null}</div>
            ))}
          </div>
          {a.status === "adopted" && <AdoptedCorner pop={popCorner} />}
          {slides.length > 1 && <div className="counter">{photo + 1} / {slides.length}</div>}
          {a.video_url && photo === 0 && <button className="vid-pill" onClick={() => { setPaused(false); goTo(1); track("video_open"); }}>{PLAY()}Watch video</button>}
          {a.video_url && photo === 1 && <button className="vid-pill round" onClick={() => setPaused(!paused)} aria-label={paused ? "Play video" : "Pause video"}>{paused ? PLAY(20) : PAUSE(20)}</button>}
          {burst > 0 && (
            <div className="burst-wrap" key={burst} aria-hidden="true">
              {BURST.map((h, i) => (
                <span key={i} className="fh" style={{ left: `${h.x}%`, animationDelay: `${h.d}s`, "--r": `${h.r}deg`, "--dx": `${h.dx}px` }}>{SOFTHEART(h.s, h.c)}</span>
              ))}
            </div>
          )}
          <div className="photo-actions">
            <button className={"pa" + (liked ? " on" : "")} onClick={() => toggleLike()} aria-pressed={liked} aria-label={liked ? "Remove heart" : "Give a heart"}>
              {HEART(liked)}{likes > 0 && <span>{likes}</span>}
            </button>
            <button className="pa" onClick={share} aria-label={shares > 0 ? `Share ${a.name}, ${shares} ${shares === 1 ? "share" : "shares"} so far` : `Share ${a.name}`}>{Icon.share(20)}<span>{shared ? "Copied" : shares > 0 ? shares.toLocaleString() : "Share"}</span></button>
          </div>
          </div>
          {slides.length > 1 && (
            <div className="thumbs">
              {slides.map(({ photo: p, video }, i) => (
                <button key={i} className={i === photo ? "on" : ""} onClick={() => goTo(i)} aria-label={video ? "Video" : `Photo ${i + 1}`}>
                  {p && <PetPhoto src={p} loading="lazy" />}
                  {video && <span className="play-dot">{PLAY(14)}</span>}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="a-info">
          <div className="a-title">
            <div>
              <h1 className={a.name.split(/\s+/).some((w) => w.length > 10) ? "long" : undefined}>{a.name}</h1>
              {(a.status !== "adopted" || views > 0) && (
                <div className="a-sub">
                  {a.status !== "adopted" && <StatusChip status={a.status} />}
                  {views > 0 && <span className="views" title={`${views} views`}>{EYE(14)}{views.toLocaleString()} views</span>}
                </div>
              )}
            </div>
            <div className="a-idwrap">
            <button className="qr-btn" onClick={() => setQr(true)} aria-label={`Show QR code for ${a.name}`}>{QR_ICON(20)}</button>
            <button className="a-id" onClick={async () => { try { await navigator.clipboard.writeText(a.code); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {} }} aria-label={`Copy pet ID ${a.code}`}>
              <span>{copied ? "Copied!" : "ID"}</span>{a.code}
            </button>
            </div>
          </div>
          <div className="a-foster">
            <Link href={`/foster/${a.foster_id}`} style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
              <Avatar src={a.foster?.photo_url} name={fosterName} size={32} />
              <span style={{ lineHeight: 1.3 }}>
                Fostered by <b style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>{fosterName}</b>
                {a.created_at && <span style={{ display: "block", color: "var(--soft)", fontSize: 13 }}>Posted {dateShort(a.created_at)}</span>}
              </span>
            </Link>
            {canEdit && <Link className="link" href={`/add?edit=${a.code}&from=animal`} style={{ marginLeft: "auto", fontSize: 14 }}>Edit</Link>}
          </div>

          {isCreator && (a.status === "adopted" ? (
            <button className="btn ghost block adopt-btn" disabled={adopting} onClick={() => setAdopted(false)}>{adopting ? "Saving…" : "Not adopted? Mark as available"}</button>
          ) : (
            <button className="btn pink block adopt-btn" disabled={adopting} onClick={() => setAdopted(true)}>{adopting ? "Saving…" : `🎉 Click here if the ${a.species === "dog" ? "dog" : "cat"} got adopted`}</button>
          ))}
          {profile?.is_admin && (
            <TransferPet a={a} onMoved={(p, n) => {
              setA((x) => ({ ...x, foster_id: p.id, foster: { id: p.id, name: p.name, photo_url: p.photo_url } }));
              setToast(n > 1 ? `Moved ${n} pets to ${p.name}` : `Moved ${a.name} to ${p.name}`);
              setTimeout(() => setToast(""), 2400);
            }} />
          )}

          <dl className="facts">
            {facts.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
          </dl>

          {fee && (
            <div className="block care">
              <h2>{fee.title}</h2>
              <ul>
                {fee.includes.map(({ icon, label }) => <li key={label}>{CareIcon[icon]()}{label}</li>)}
              </ul>
              <p>Adoption fee is {fee.price}, everything included.{fee.extra && <><br />{fee.extra}</>}</p>
            </div>
          )}

          {a.good_with?.length > 0 && (
            <div className="block">
              <h2>Gets along with</h2>
              <div className="seg" style={{ marginTop: 10 }}>
                {a.good_with.map((g) => (
                  <span key={g} className="chip" style={{ cursor: "default" }}>{g === "cats" ? Icon.cat(18) : g === "dogs" ? Icon.dog(18) : Icon.kid(18)}{g[0].toUpperCase() + g.slice(1)}</span>
                ))}
              </div>
            </div>
          )}

          {(a.description || a.personality?.length > 0) && (
            <div className="block">
              <h2>About {a.name}</h2>
              {a.personality?.length > 0 && <div className="seg" style={{ marginTop: 10 }}>{a.personality.map((t) => <Trait key={t} t={t} />)}</div>}
              {a.description && <p className="desc">{a.description}</p>}
            </div>
          )}

          {(family.mom || family.siblings.length > 0 || family.babies.length > 0) && (
            <div className="block">
              <h2>Family</h2>
              <div className="famcards">
                {[...(family.mom ? [[family.mom, "Mom"]] : []), ...family.siblings.map((m) => [m, "Sibling"]), ...family.babies.map((m) => [m, "Baby"])].map(([m, label]) => (
                  <Link key={m.id} href={`/animal/${m.code}`} className="famcard">
                    {m.photos?.[0] ? <PetPhoto src={m.photos[0]} loading="lazy" /> : <span className="ph0" />}
                    <b>{m.name}</b>
                    <span className="soft">{label}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="block meet">
            <h2>Meet {a.name}</h2>
            <div className="meet-row">
              <img src="/img/petsmart.png" alt="PetSmart" className="pslogo" />
              <div className="locbtns">
                {locationsOf(a).map((l) => (
                  <button key={l.name} className="locbtn" onClick={() => setPlace(l)} aria-label={l.appointment ? `${l.name}, by appointment` : l.name}>{NAV}{l.name}{l.appointment && <span className="appt-tag" aria-hidden="true">APPT</span>}</button>
                ))}
              </div>
            </div>
            <MeetHint locs={locationsOf(a)} who={fosterName} name={a.name} />
          </div>

          {a.species === "cat" && isYoung(a) && (
            <Link href={KITTEN_KIT.path} className="kit-line" onClick={() => track("kit_open")}>
              <span className="kit-line-text">
                <span>First time with a kitten?<b>See the starter kit{Icon.chevron(16)}</b></span>
                <img src="/img/kitten-yarn.png" alt="" width={553} height={213} />
              </span>
              <span className="kit-line-items" aria-hidden="true">
                {KITTEN_KIT.groups.flatMap((g) => g.items).slice(0, 5).map((it) => <span key={it.id}><img src={it.img} alt="" /></span>)}
              </span>
            </Link>
          )}

          <Comments a={a} comments={comments} reload={loadComments} loginHref={loginHref} />
        </section>

        <aside className="a-side">
          <AskBtn />
        </aside>
      </div>

      <div className="bar a-bar">
        <AskBtn />
      </div>

      {toast && <div className="toast" role="status">{toast}</div>}

      {qr && <QrModal name={a.name} code={a.code} onClose={closeQr} />}

      {place && (
        <Sheet title={`${place.name} PetSmart`} onClose={() => setPlace(null)}>
          <p style={{ fontSize: 15, lineHeight: 1.5, marginTop: 12 }}>{place.address}<br /><span style={{ color: "var(--soft)" }}>{place.appointment ? `By appointment only. Message ${fosterName} to set up a time.` : `${place.when}, ${MEET_HOURS}`}</span></p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
            {place.appointment && <button className="btn block ask-btn" onClick={() => { setPlace(null); openMessage(); }}><span>Ask about {a.name}</span></button>}
            <a className={"btn block" + (place.appointment ? " ghost" : "")} href={place.google} target="_blank" rel="noreferrer">Open in Google Maps</a>
            <a className="btn block ghost" href={place.apple} target="_blank" rel="noreferrer">Open in Apple Maps</a>
          </div>
        </Sheet>
      )}

      {contact && (
        <Sheet title={`Ask about ${a.name}`} onClose={() => setContact(null)}>
          <p style={{ fontSize: 15, lineHeight: 1.5, marginTop: 12 }}>{a.name} is fostered by <b>{fosterName}</b>.{(contact.phone || contact.email) && " We'll start the message for you, with the ID and link."}</p>
          {apptLocs.length > 0 && (
            <div className="appt-note">
              <span className="appt-tag static">APPT</span>
              <span>{apptLocs.map((l) => l.name).join(" & ")} is by appointment only.</span>
            </div>
          )}
          {contact.phone && usesCoordinator(a.foster_id) && <p className="hint" style={{ marginTop: 8 }}>The number below is for {COORDINATOR.name}, {COORDINATOR.role}.</p>}
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
            {contact.phone && (
              <a className="btn block ph-no-capture" onClick={() => track("contact_click", { method: "text" })} href={`sms:${contact.phone}?&body=${encodeURIComponent(`${starter(usesCoordinator(a.foster_id) ? COORDINATOR.name : a.foster?.name)}\n${petUrl}`)}`}>Text {contact.phone}</a>
            )}
            {contact.email && (
              <a className={"btn block ph-no-capture" + (contact.phone ? " ghost" : "")} onClick={() => track("contact_click", { method: "email" })} href={`mailto:${contact.email}?subject=${encodeURIComponent(`About ${a.name} (${a.code})`)}&body=${encodeURIComponent(`${starter(a.foster?.name)}\r\n\r\n${petUrl}`)}`}>Email {contact.email}</a>
            )}
            {!contact.phone && !contact.email && <div className="hint">This foster hasn&apos;t added contact details yet. Leave a comment below instead.</div>}
          </div>
        </Sheet>
      )}
    </main>
  );
}

function MeetHint({ locs, who, name }) {
  const walkIn = locs.filter((l) => !l.appointment);
  const appt = locs.filter((l) => l.appointment);
  const names = (ls) => ls.map((l) => l.name).join(" & ");
  return (
    <p className="hint" style={{ marginTop: 10, lineHeight: 1.5 }}>
      {walkIn.length > 0 && <>{names(walkIn)}: weekends, {MEET_HOURS}. </>}
      {appt.length > 0 && <>{names(appt)}: by appointment. </>}
      Message {who} {appt.length && !walkIn.length ? "to set up a time" : `to check ${name} will be there`}.
    </p>
  );
}

function Comments({ a, comments, reload, loginHref }) {
  const { user } = useAuth();
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // Links in comment emails end in #comments: jump there once the comments have loaded.
  const box = useRef(null);
  const jumped = useRef(false);
  useEffect(() => {
    if (jumped.current || !comments.length || window.location.hash !== "#comments") return;
    jumped.current = true;
    box.current?.scrollIntoView();
  }, [comments]);
  const top = comments.filter((c) => !c.parent_id);
  const kids = (id) => comments.filter((c) => c.parent_id === id);

  async function post(e) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setErr("");
    // Goes through the server so it can email the foster, or the person being replied to.
    let error;
    try {
      const { data } = await supabase.auth.getSession();
      const r = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token || ""}` },
        body: JSON.stringify({ animal_id: a.id, body: body.trim(), parent_id: replyTo?.id || null }),
      });
      if (!r.ok) error = (await r.json().catch(() => ({}))).error || "Couldn't post that. Please try again.";
    } catch { error = "Couldn't post that. Check your connection and try again."; }
    setBusy(false);
    if (error) return setErr(error);
    setBody("");
    setReplyTo(null);
    reload();
  }
  async function remove(id) {
    await supabase.from("comments").delete().eq("id", id);
    reload();
  }

  const One = ({ c, reply }) => {
    const isFoster = c.author?.id === a.foster_id;
    return (
      <div className="cm" style={reply ? { marginLeft: 28 } : null}>
        <Avatar src={c.author?.photo_url} name={c.author?.name} size={reply ? 28 : 32} grey={!isFoster} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="cm-h"><b>{c.author?.name || "Someone"}</b>{isFoster && <span className="tag">Foster</span>}<span className="when">{timeAgo(c.created_at)}</span></div>
          <div className="cm-b">{c.body}</div>
          <div className="cm-a">
            {user && !reply && <button className="link" onClick={() => setReplyTo(c)}>Reply</button>}
            {user && c.user_id === user.id && <button className="link" onClick={() => remove(c.id)}>Delete</button>}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="block comments" id="comments" ref={box}>
      <h2>Questions and comments{comments.length ? ` (${comments.length})` : ""}</h2>
      <div className="cms">
        {top.length === 0 && <div className="hint" style={{ marginTop: 0 }}>No comments yet. Ask {a.foster?.name || "the foster"} anything.</div>}
        {top.map((c) => (
          <div key={c.id} className="thread">
            <One c={c} />
            {kids(c.id).map((r) => <One key={r.id} c={r} reply />)}
          </div>
        ))}
      </div>
      {user ? (
        <form onSubmit={post} className="cform">
          {replyTo && <div className="hint" style={{ marginTop: 0, marginBottom: 8 }}>Replying to {replyTo.author?.name} · <button type="button" className="link" onClick={() => setReplyTo(null)}>Cancel</button></div>}
          <textarea className="inp" value={body} onChange={(e) => setBody(e.target.value)} placeholder={`Ask about ${a.name}…`} rows={3} maxLength={2000} />
          {err && <div className="err">{err}</div>}
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
            <button className="btn" disabled={busy || !body.trim()}>{busy ? "Posting…" : "Post"}</button>
          </div>
        </form>
      ) : (
        <div className="loginbox">
          <div style={{ fontWeight: 600 }}>Want to ask something?</div>
          <div style={{ fontSize: 14, color: "var(--soft)", marginTop: 4 }}>Log in to comment. It keeps spam away from our fosters.</div>
          <Link className="btn" href={loginHref} style={{ marginTop: 14 }}>Log in to comment</Link>
        </div>
      )}
    </div>
  );
}
