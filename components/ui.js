"use client";
import { useEffect } from "react";
import { tintFor } from "@/lib/pets";

export function Avatar({ src, name, size = 32, grey = false }) {
  const initial = (name || "?").trim().charAt(0).toUpperCase() || "?";
  if (src) return <img className="avatar" src={src} alt="" width={size} height={size} style={{ width: size, height: size }} />;
  return (
    <span className={"avatar" + (grey ? " grey" : "")} aria-hidden="true" style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}>
      {initial}
    </span>
  );
}

export function StatusChip({ status }) {
  const label = status === "soon" ? "Available soon" : status === "adopted" ? "Adopted" : "Available";
  return <span className={"status " + (status || "available")}>{label}</span>;
}

const P = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
export const Icon = {
  menu: (s = 24) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M4 7h16M4 12h16M4 17h16" /></svg>,
  close: (s = 24) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M6 6l12 12M18 6L6 18" /></svg>,
  back: (s = 24) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M15 5l-7 7 7 7" /></svg>,
  search: (s = 18) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>,
  filter: (s = 22) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>,
  check: (s = 16) => <svg width={s} height={s} viewBox="0 0 24 24" {...P} strokeWidth={2.5}><path d="M5 12l5 5 9-10" /></svg>,
  x: (s = 16) => <svg width={s} height={s} viewBox="0 0 24 24" {...P} strokeWidth={2.5}><path d="M7 7l10 10M17 7L7 17" /></svg>,
  q: (s = 16) => <svg width={s} height={s} viewBox="0 0 24 24" {...P} strokeWidth={2.2}><path d="M9.5 9a2.5 2.5 0 115 .5c0 1.5-2.5 2-2.5 3.5" /><circle cx="12" cy="17.5" r=".6" fill="currentColor" /></svg>,
  plus: (s = 20) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M12 5v14M5 12h14" /></svg>,
  minus: (s = 20) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M5 12h14" /></svg>,
  share: (s = 20) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7z" /></svg>,
  camera: (s = 22) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>,
  chevron: (s = 18) => <svg width={s} height={s} viewBox="0 0 24 24" {...P}><path d="M9 6l6 6-6 6" /></svg>,
  cat: (s = 28) => <svg width={s} height={s} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M7 4l5 6h8l5-6v12c0 6-4 11-9 11S7 22 7 16z" /><circle cx="12.5" cy="15.5" r="1.4" fill="#fff" /><circle cx="19.5" cy="15.5" r="1.4" fill="#fff" /></svg>,
  dog: (s = 28) => <svg width={s} height={s} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M10 6c4-2 8-2 12 0l4 2-1 8-3-2v6c0 4-3 7-6 7s-6-3-6-7v-6l-3 2-1-8z" /><circle cx="13" cy="15" r="1.3" fill="#fff" /><circle cx="19" cy="15" r="1.3" fill="#fff" /><ellipse cx="16" cy="20" rx="2" ry="1.4" fill="#fff" /></svg>,
  kid: (s = 28) => <svg width={s} height={s} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><circle cx="16" cy="9" r="5" /><path d="M8 28c0-6 3.5-10 8-10s8 4 8 10z" /></svg>,
};

export function Sheet({ title, onClose, children, footer }) {
  useScrollLock(true);
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <span>{title}</span>
          <button className="icon" onClick={onClose} aria-label="Close">{Icon.close()}</button>
        </div>
        <div className="sheet-b">{children}</div>
        {footer && <div className="sheet-f">{footer}</div>}
      </div>
    </div>
  );
}

const PAW = (
  <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
    <ellipse cx="20" cy="27" rx="9" ry="7.5" /><ellipse cx="9" cy="16" rx="3.6" ry="4.6" /><ellipse cx="16" cy="9.5" rx="3.6" ry="4.8" /><ellipse cx="24" cy="9.5" rx="3.6" ry="4.8" /><ellipse cx="31" cy="16" rx="3.6" ry="4.6" />
  </svg>
);

export function PawWalk() {
  const steps = Array.from({ length: 8 }, (_, i) => ({
    left: `${18 + i * 8 + (i % 2 ? 6 : -6)}%`,
    top: `${86 - i * 10}%`,
    rot: i % 2 ? 15 : -20,
    delay: i * 0.09,
  }));
  return (
    <div className="paws" aria-hidden="true">
      {steps.map((s, i) => (
        <div key={i} className="paw" style={{ left: s.left, top: s.top, animationDelay: `${s.delay}s` }}>
          <div style={{ transform: `rotate(${s.rot}deg)` }}>{PAW}</div>
        </div>
      ))}
    </div>
  );
}

export function Trait({ t, on = true, onClick }) {
  const c = tintFor(t);
  const style = on ? { background: c.bg, color: c.fg, borderColor: c.bg } : undefined;
  if (onClick) return <button type="button" className={"chip trait" + (on ? " on" : "")} style={style} onClick={onClick} aria-pressed={on}>{t}</button>;
  return <span className="chip trait on" style={{ ...style, cursor: "default" }}>{t}</span>;
}

// Stop the page behind a pop-up from scrolling (keeps sheets and bars steady on phones).
export function useScrollLock(on = true) {
  useEffect(() => {
    if (!on) return;
    const y = window.scrollY;
    const b = document.body.style;
    const prev = { position: b.position, top: b.top, width: b.width, overflow: b.overflow };
    Object.assign(b, { position: "fixed", top: `-${y}px`, width: "100%", overflow: "hidden" });
    return () => { Object.assign(b, prev); window.scrollTo(0, y); };
  }, [on]);
}
