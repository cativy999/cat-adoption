"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import Header from "@/components/Header";
import AnimalCard from "@/components/AnimalCard";
import { Icon, Sheet } from "@/components/ui";
import Logo from "@/components/Logo";
import { WaitlistBar, WaitlistCard, WaitlistInline } from "@/components/Waitlist";
import { useAuth } from "@/lib/auth";
import { CATEGORIES, SLUG_ALIASES, loadAnimals, STATUS, SWATCH } from "@/lib/pets";
import { supabase } from "@/lib/supabase";
import "../list.css";

const EMPTY = { sex: [], status: [], good: [], color: [] };
const QUICK = [
  { label: "All" },
  { label: "Available now", key: "status", val: ["available"] },
  { label: "Available soon", key: "status", val: ["soon"] },
  { label: "Female", key: "sex", val: ["female"] },
  { label: "Male", key: "sex", val: ["male"] },
  { label: "Good with cats", key: "good", val: ["cats"] },
  { label: "Good with dogs", key: "good", val: ["dogs"] },
  { label: "Good with kids", key: "good", val: ["kids"] },
];
const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

// Kept between visits, so coming back from a pet shows the list right away at the same spot.
let cached = null;
const slugIndex = (s) => Math.max(0, CATEGORIES.findIndex((c) => c.slug === (SLUG_ALIASES[s] || s)));

export default function List() {
  const { cat } = useParams();
  // Swiping between categories rewrites the URL, so on Back read the real address, not the original link.
  const [idx, setIdx] = useState(() => slugIndex(typeof window !== "undefined" ? window.location.pathname.split("/")[2] || cat : cat));
  const category = CATEGORIES[idx];
  const touch = useRef(null);
  const { user } = useAuth();
  const [everyone, setEveryone] = useState(cached);
  const [f, setF] = useState(EMPTY);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState("");
  const [cols, setCols] = useState(2); // pet grid is 2 columns on phones, 4 from 900px
  useEffect(() => { const m = window.matchMedia("(min-width: 900px)"); const f = () => setCols(m.matches ? 4 : 2); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);

  // Load every animal once, so switching between categories is instant.
  useEffect(() => {
    if (!supabase) { setEveryone([]); return; }
    loadAnimals(supabase, "*, foster:profiles!animals_foster_id_fkey(name,photo_url)", (q) => q.order("created_at", { ascending: false })).then((d) => { cached = d; setEveryone(d); }, () => setEveryone(cached || []));
  }, []);

  // Remember the scroll spot when a pet is opened, and return to it on Back.
  useEffect(() => {
    if (!everyone) return;
    const key = "list-scroll:" + location.pathname;
    const y = Number(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
    if (y) requestAnimationFrame(() => window.scrollTo(0, y));
  }, [everyone]);
  function rememberSpot(e) {
    if (e.target.closest('a[href^="/animal/"]')) sessionStorage.setItem("list-scroll:" + location.pathname, String(window.scrollY));
  }

  const all = useMemo(() => (everyone ? everyone.filter(category.test) : null), [everyone, category]);

  function goTo(i) {
    const n = Math.max(0, Math.min(CATEGORIES.length - 1, i));
    if (n === idx) return;
    setIdx(n);
    window.history.replaceState(null, "", `/list/${CATEGORIES[n].slug}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function onTouchStart(e) {
    if (e.target.closest(".chips, .sheet, .cat-switch, .pcard .ph, .wl-bar, .wl-inline, input, textarea")) { touch.current = null; return; }
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY, at: Date.now() };
  }
  function onTouchEnd(e) {
    const s0 = touch.current;
    touch.current = null;
    if (!s0) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s0.x, dy = t.clientY - s0.y;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && Date.now() - s0.at < 700) goTo(dx < 0 ? idx + 1 : idx - 1);
  }

  const colors = useMemo(() => [...new Set((all || []).map((a) => a.color).filter(Boolean))], [all]);
  const matched = useMemo(
    () =>
      (all || []).filter(
        (a) =>
          (!f.sex.length || f.sex.includes(a.sex)) &&
          (!f.status.length || f.status.includes(a.status)) &&
          (!f.good.length || f.good.every((g) => a.good_with?.includes(g))) &&
          (!f.color.length || f.color.includes(a.color))
      ),
    [all, f]
  );
  const shown = matched.filter((a) => a.status !== "adopted");
  const homed = matched.filter((a) => a.status === "adopted");

  const isOn = (q) => (q.key ? same(f[q.key], q.val) : same(f.sex, []) && same(f.good, []) && same(f.color, []) && same(f.status, EMPTY.status));
  const tapQuick = (q) => setF(q.key ? (isOn(q) ? { ...f, [q.key]: q.key === "status" ? EMPTY.status : [] } : { ...f, [q.key]: q.val }) : { ...EMPTY });
  const nFilters = f.sex.length + f.good.length + f.color.length + (same(f.status, EMPTY.status) ? 0 : 1);

  const panel = <Filters f={f} setF={setF} colors={colors} />;

  return (
    <main onClickCapture={rememberSpot} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={{ overflowX: "clip", minHeight: "100vh" }}>
      <Header back="/" line />
      <div className="wrap">
        <div className="cat-switch" role="tablist" aria-label="Categories">
          {CATEGORIES.map((c, i) => (
            <button key={c.slug} role="tab" aria-selected={i === idx} className={i === idx ? "on" : ""} onClick={() => goTo(i)}>{c.name}</button>
          ))}
        </div>

        {!user && (
          <Link href="/login" className="foster-pill"><Logo size={22} /><span>Are you a foster? <b>Log in to add animals</b></span>{Icon.chevron(16)}</Link>
        )}

        <div className="chipbar">
          <div className="chips">
            {QUICK.map((q) => (
              <button key={q.label} className={"chip" + (isOn(q) ? " on" : "")} onClick={() => tapQuick(q)}>{q.label}</button>
            ))}
          </div>
          <button className="icon fbtn" onClick={() => setSheet(true)} aria-label="Filters">
            {Icon.filter()}{nFilters > 0 && <span className="badge">{nFilters}</span>}
          </button>
        </div>
        <div className="count">{all ? `${shown.length} looking for homes` : "Loading…"}</div>

        <div className="list-body">
          <aside className="side">{panel}</aside>
          <div style={{ flex: 1, minWidth: 0 }}>
            {all && shown.length === 0 && homed.length === 0 && (
              <div className="empty">
                <img className={"empty-pixel " + category.species} src={`/img/pixel-${category.species}.svg`} alt="" />
                {all.length === 0 ? (
                  <>No {category.name.toLowerCase()} right now.<br />Check back soon!<WaitlistInline key={category.slug} species={category.species} onToast={setToast} /></>
                ) : (
                  <>No {category.name.toLowerCase()} match these filters right now.<br /><button className="link" style={{ marginTop: 12 }} onClick={() => setF(EMPTY)}>Clear filters</button></>
                )}
              </div>
            )}
            <div className="grid" key={category.slug}>{shown.map((a, i) => {
              // Waiting-list card after the first 3 full rows, then every 6 rows (or at the end of a short list).
              const n = i + 1, first = 3 * cols, card = n === first || (n > first && (n - first) % (6 * cols) === 0) || (n === shown.length && shown.length >= 2 && shown.length < first);
              return card ? [<AnimalCard key={a.id} a={a} />, <WaitlistCard key={"wl" + n} species={category.species} onToast={setToast} />] : <AnimalCard key={a.id} a={a} />;
            })}</div>
            {homed.length > 0 && (
              <div className="homed">
                <h2>Found their homes <span>{homed.length}</span></h2>
                <p>Happy endings from our fosters 🧡</p>
                <div className="grid">{homed.map((a) => <AnimalCard key={a.id} a={a} />)}</div>
              </div>
            )}
          </div>
        </div>
        <div style={{ height: 48 }} />
      </div>

      {sheet && (
        <Sheet
          title="Filters"
          onClose={() => setSheet(false)}
          footer={
            <div style={{ display: "flex", gap: 12 }}>
              <button className="btn ghost" style={{ flex: 1 }} onClick={() => setF(EMPTY)}>Clear</button>
              <button className="btn" style={{ flex: 2 }} onClick={() => setSheet(false)}>Show {shown.length}</button>
            </div>
          }
        >
          {panel}
        </Sheet>
      )}
      {all && all.length > 0 && <WaitlistBar species={category.species} onToast={setToast} />}
      {toast && <div className="toast" role="status" key={toast} onAnimationEnd={() => setToast("")}>{toast}</div>}
    </main>
  );
}

function Filters({ f, setF, colors }) {
  const tog = (k, v) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
  const Group = ({ title, k, opts }) => (
    <div className="fgroup">
      <div className="ftitle">{title}</div>
      <div className="seg">
        {opts.map(([v, l]) => (
          <button key={v} className={"chip" + (f[k].includes(v) ? " on" : "")} onClick={() => tog(k, v)}>
            {k === "color" && <i className="dot" style={{ background: SWATCH[v] || "#ccc" }} />}{l}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <>
      <Group title="Status" k="status" opts={Object.entries(STATUS)} />
      <Group title="Sex" k="sex" opts={[["female", "Female"], ["male", "Male"]]} />
      <Group title="Gets along with" k="good" opts={[["cats", "Cats"], ["dogs", "Dogs"], ["kids", "Kids"]]} />
      {colors.length > 0 && <Group title="Color" k="color" opts={colors.map((c) => [c, c])} />}
    </>
  );
}
