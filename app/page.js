"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Header from "@/components/Header";
import { Icon, PawWalk } from "@/components/ui";
import { CATEGORIES, dateShort } from "@/lib/pets";
import { supabase } from "@/lib/supabase";
import "./home.css";

const COPIES = 5;
const STEP = 218; // 286 card - 2*34 overlap
const LOOP = Array.from({ length: COPIES * 3 }, (_, i) => ({ ...CATEGORIES[i % 3], key: i }));

export default function Home() {
  const router = useRouter();
  const rail = useRef(null);
  const [idx, setIdx] = useState(6);
  const [counts, setCounts] = useState({});
  const [updated, setUpdated] = useState(null);
  const [walking, setWalking] = useState(null);
  const [q, setQ] = useState("");
  const [hit, setHit] = useState(null);
  const [miss, setMiss] = useState("");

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
    if (el) el.scrollLeft = 6 * STEP;
  }, []);

  function onScroll() {
    const el = rail.current;
    const i = Math.round(el.scrollLeft / STEP);
    if (i !== idx) setIdx(i);
    clearTimeout(onScroll.t);
    onScroll.t = setTimeout(() => {
      const j = Math.round(el.scrollLeft / STEP);
      if (j < 3 || j > COPIES * 3 - 4) {
        const k = j < 3 ? j + 6 : j - 6;
        el.style.scrollSnapType = "none";
        el.scrollLeft = k * STEP;
        el.style.scrollSnapType = "";
        setIdx(k);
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
    const { data } = await supabase.from("animals").select("code,name,photos").eq("code", code).maybeSingle();
    if (data) setHit(data);
    else setMiss(code);
  }

  return (
    <main>
      <Header />
      <div className="home-top">
        <div className="kicker">New faces{updated ? ` · updated ${dateShort(updated)}` : ""}</div>
        <h1>Pick a photo to meet<br />who&apos;s looking for a home</h1>
      </div>

      <div className="rail" ref={rail} onScroll={onScroll}>
        {LOOP.map((c, i) => (
          <Card key={c.key} n={counts[c.slug]} c={c} cls={(i === idx ? "on" : i < idx ? "left" : "right") + (walking && i === idx ? " press" : "")} onClick={() => go(c, i)} />
        ))}
      </div>
      <div className="dots" aria-hidden="true">
        {CATEGORIES.map((c, i) => <span key={c.slug} className={idx % 3 === i ? "on" : ""} />)}
      </div>

      <div className="fan">
        {CATEGORIES.map((c, i) => (
          <Card key={c.slug} n={counts[c.slug]} c={c} cls={i === 0 ? "left" : i === 2 ? "right" : "on"} onClick={() => go(c)} />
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
            {hit.photos?.[0] ? <img src={hit.photos[0]} alt="" /> : <span style={{ width: 40, height: 40, borderRadius: 8, background: "var(--fill)" }} />}
            <span style={{ flex: 1, fontSize: 15 }}><strong>{hit.name}</strong> · {hit.code}</span>
            {Icon.chevron()}
          </Link>
        )}
        {miss && <div className="err">No pet with ID {miss}. Check the letters and try again.</div>}
      </div>

      {walking && <PawWalk />}
    </main>
  );
}

function Card({ c, n = 0, cls, onClick }) {
  return (
    <button className={"pol " + cls} onClick={onClick} aria-label={`${c.name}, ${n} looking for homes`}>
      <div className="ph"><img src={c.img} alt="" /></div>
      <div className="cap">
        <b>{c.name}</b>
        <span>{n} looking for homes</span>
      </div>
    </button>
  );
}
