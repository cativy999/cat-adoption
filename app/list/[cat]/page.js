"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import Header from "@/components/Header";
import AnimalCard from "@/components/AnimalCard";
import { Icon, Sheet } from "@/components/ui";
import { useAuth, canAdd } from "@/lib/auth";
import { CATEGORIES, STATUS, SWATCH } from "@/lib/pets";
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

export default function List() {
  const { cat } = useParams();
  const router = useRouter();
  const idx = Math.max(0, CATEGORIES.findIndex((c) => c.slug === cat));
  const category = CATEGORIES[idx];
  const touch = useRef(null);
  const [enter, setEnter] = useState("");
  const [leave, setLeave] = useState("");

  useEffect(() => {
    const d = sessionStorage.getItem("listSlide");
    if (d) { setEnter(d); sessionStorage.removeItem("listSlide"); }
  }, []);

  function goTo(i, dir) {
    const n = (i + CATEGORIES.length) % CATEGORIES.length;
    sessionStorage.setItem("listSlide", dir);
    setLeave(dir);
    setTimeout(() => router.push(`/list/${CATEGORIES[n].slug}`), 180);
  }
  function onTouchStart(e) {
    if (e.target.closest(".chips, .sheet, input, textarea")) { touch.current = null; return; }
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY, at: Date.now() };
  }
  function onTouchEnd(e) {
    const s0 = touch.current;
    touch.current = null;
    if (!s0) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s0.x, dy = t.clientY - s0.y;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && Date.now() - s0.at < 700) {
      if (dx < 0) goTo(idx + 1, "left"); else goTo(idx - 1, "right");
    }
  }
  const { user, profile } = useAuth();
  const [all, setAll] = useState(null);
  const [f, setF] = useState(EMPTY);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    if (!supabase) { setAll([]); return; }
    supabase
      .from("animals")
      .select("*, foster:profiles(name,photo_url)")
      .eq("species", category.species)
      .order("created_at", { ascending: false })
      .then(({ data }) => setAll((data || []).filter(category.test)), () => setAll([]));
  }, [category]);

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
    <main onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={{ overflowX: "clip", minHeight: "100vh" }}>
      <Header back="/" line />
      <div className={"wrap slide" + (enter ? " in-" + enter : "") + (leave ? " out-" + leave : "")}>
        <div className="cat-tabs" role="tablist" aria-label="Categories">
          {CATEGORIES.map((c, i) => (
            <button key={c.slug} role="tab" aria-selected={i === idx} className={i === idx ? "on" : ""} onClick={() => i !== idx && goTo(i, i > idx ? "left" : "right")}>{c.name}</button>
          ))}
        </div>
        <div className="list-top">
          <h1>{category.name}</h1>
          <div className="count">{all ? `${shown.length} looking for homes` : "Loading…"}</div>
        </div>

        {!user && (
          <Link href="/login" className="foster-pill">Are you a foster? <b>Log in to add animals</b>{Icon.chevron(16)}</Link>
        )}
        {canAdd(profile) && (
          <Link href={`/add?species=${category.species}`} className="foster-pill">{Icon.plus(16)} <b>Add an animal</b></Link>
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

        <div className="list-body">
          <aside className="side">{panel}</aside>
          <div style={{ flex: 1, minWidth: 0 }}>
            {all && shown.length === 0 && homed.length === 0 && (
              <div className="empty">No {category.name.toLowerCase()} match these filters right now.<br /><button className="link" style={{ marginTop: 12 }} onClick={() => setF(EMPTY)}>Clear filters</button></div>
            )}
            <div className="grid">{shown.map((a) => <AnimalCard key={a.id} a={a} />)}</div>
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
