"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Header from "@/components/Header";
import PetPhoto from "@/components/PetPhoto";
import { Icon, PawWalk } from "@/components/ui";
import { takeNext } from "@/lib/afterLogin";
import { useAuth } from "@/lib/auth";
import { CATEGORIES, dateShort } from "@/lib/pets";
import { supabase } from "@/lib/supabase";
import "./home.css";

const COPIES = 5;
const STEP = 218; // 286 card - 2*34 overlap
const N = CATEGORIES.length;
const START = N * 2; // middle copy, so you can swipe either way
// Desktop fan order: Kittens sit in the middle, since there are usually the most.
const FAN = ["cats", "kittens", "puppies", "dogs"].map((s) => CATEGORIES.find((c) => c.slug === s));
const LOOP = Array.from({ length: COPIES * N }, (_, i) => ({ ...CATEGORIES[i % N], key: i }));

export default function Home() {
  const router = useRouter();
  const rail = useRef(null);
  const [idx, setIdx] = useState(START);
  const [counts, setCounts] = useState({});
  const [updated, setUpdated] = useState(null);
  const [walking, setWalking] = useState(null);
  const [q, setQ] = useState("");
  const [hit, setHit] = useState(null);
  const [miss, setMiss] = useState("");
  const { user } = useAuth();

  // Just logged in but landed here: carry on to where they were headed.
  useEffect(() => {
    const next = user && takeNext();
    if (next && next !== "/") router.replace(next);
  }, [user, router]);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from("animals")
      .select("species,birthday,status,updated_at")
      .neq("status", "adopted")
      .then(({ data }) => {
        const c = {};
        let last = null;
        (data || []).forEach((a) => {
          const cat = CATEGORIES.find((k) => k.test(a));
          if (cat) c[cat.slug] = (c[cat.slug] || 0) + 1;
          if (!last || a.updated_at > last) last = a.updated_at;
        });
        setCounts(c);
        setUpdated(last);
      });
  }, []);

  useEffect(() => {
    const el = rail.current;
    if (el) el.scrollLeft = START * STEP;
  }, []);

  function onScroll() {
    const el = rail.current;
    const i = Math.round(el.scrollLeft / STEP);
    if (i !== idx) setIdx(i);
    clearTimeout(onScroll.t);
    onScroll.t = setTimeout(() => {
      const j = Math.round(el.scrollLeft / STEP);
      if (j < N || j > COPIES * N - N - 1) {
        const k = j < N ? j + START : j - START;
        el.classList.add("jump"); // swap to the matching copy without any visible motion
        el.style.scrollSnapType = "none";
        el.scrollLeft = k * STEP;
        el.style.scrollSnapType = "";
        setIdx(k);
        setTimeout(() => el.classList.remove("jump"), 60);
      }
    }, 140);
  }

  function go(cat, i) {
    if (i !== undefined && i !== idx) {
      rail.current?.scrollTo({ left: i * STEP, behavior: "smooth" });
      return;
    }
    setWalking(cat.slug);
    setTimeout(() => router.push(`/list/${cat.slug}`), 950);
  }

  async function find(e) {
    e.preventDefault();
    const code = q.trim().toUpperCase();
    setHit(null);
    setMiss("");
    if (!code || !supabase) return;
    setWalking("find");
    const started = Date.now();
    const { data } = await supabase.from("animals").select("code").eq("code", code).maybeSingle();
    if (data) {
      setTimeout(() => router.push(`/animal/${data.code}`), Math.max(0, 600 - (Date.now() - started)));
    } else {
      setWalking(null);
      setMiss(code);
    }
  }

  return (
    <main>
      <Header />
      <div className="home-top">
        <h1>Meet this weekend&apos;s crew</h1>
        <div className="meetline">
          <img src="/img/petsmart.png" alt="PetSmart" />
          <span>Meet them at <b>Hawthorne</b> &amp; <b>Redondo</b></span>
        </div>
      </div>

      <div className="rail" ref={rail} onScroll={onScroll}>
        {LOOP.map((c, i) => (
          <Card key={c.key} n={counts[c.slug]} c={c} cls={(i === idx ? "on" : i < idx ? "left" : "right") + (walking && i === idx ? " press" : "")} onClick={() => go(c, i)} />
        ))}
      </div>
      <div className="dots" aria-hidden="true">
        {CATEGORIES.map((c, i) => <span key={c.slug} className={idx % N === i ? "on" : ""} />)}
      </div>

      <div className="fan">
        {FAN.map((c, i) => (
          <Card key={c.slug} n={counts[c.slug]} c={c} cls={i === 0 ? "left" : i === N - 1 ? "right" : "on"} onClick={() => go(c)} />
        ))}
      </div>

      <div className="idbox">
        <div className="q">Know who you&apos;re looking for?</div>
        <form className="idform" onSubmit={find}>
          <label className="in">
            <span className="sr">Pet ID</span>
            {Icon.search()}
            <input value={q} onChange={(e) => { setQ(e.target.value); setMiss(""); setHit(null); }} placeholder="Enter pet ID, e.g. K7Q2" maxLength={6} autoCapitalize="characters" />
          </label>
          <button className="btn" type="submit">Find</button>
        </form>
        {hit && (
          <Link className="idhit" href={`/animal/${hit.code}`}>
            {hit.photos?.[0] ? <PetPhoto src={hit.photos[0]} /> : <span style={{ width: 40, height: 40, borderRadius: 8, background: "var(--fill)" }} />}
            <span style={{ flex: 1, fontSize: 15 }}><strong>{hit.name}</strong> · {hit.code}</span>
            {Icon.chevron()}
          </Link>
        )}
        {miss && <div className="err">No pet with ID {miss}. Check the letters and try again.</div>}
        <Link className="link foster-link" href="/apply">Want to foster?</Link>
      </div>

      {walking && <PawWalk />}
    </main>
  );
}

function Card({ c, n = 0, cls, onClick }) {
  return (
    <button className={"pol " + cls} onClick={onClick} aria-label={`${c.name}, ${n} looking for homes`}>
      <div className="ph"><img src={c.img} alt="" /></div>
      <Floaters kind={c.floater} color={c.tint} />
      <div className="cap">
        <b>{c.name}</b>
        <span>{n} looking for homes</span>
      </div>
    </button>
  );
}

const SPOTS = [
  { x: 12, d: 0, s: 18, r: -14 },
  { x: 30, d: 0.9, s: 13, r: 10 },
  { x: 52, d: 0.4, s: 20, r: -6 },
  { x: 70, d: 1.4, s: 14, r: 14 },
  { x: 86, d: 0.7, s: 16, r: -10 },
  { x: 42, d: 1.9, s: 12, r: 6 },
];

function Floaters({ kind, color }) {
  return (
    <span className="floaters" aria-hidden="true">
      {SPOTS.map((p, i) => (
        <span key={i} className="fl" style={{ left: `${p.x}%`, animationDelay: `${p.d}s`, "--r": `${p.r}deg` }}>
          {kind === "sun" ? (
            <svg width={p.s + 4} height={p.s + 4} viewBox="0 0 24 24" fill={color} stroke={color} strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="4.5" />
              <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" fill="none" />
            </svg>
          ) : (
            <svg width={p.s} height={p.s} viewBox="0 0 24 24" fill={color}>
              <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 5.3 3.1 1.7-1.9 3.2-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" />
            </svg>
          )}
        </span>
      ))}
    </span>
  );
}
