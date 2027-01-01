"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Avatar, NewTag, StatusChip } from "./ui";
import AdoptedCorner from "./AdoptedCorner";
import PetPhoto from "./PetPhoto";
import "./video.css";
import { ageText, sexText } from "@/lib/pets";

export const EYE = (s = 14) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
  </svg>
);
export const SMALL_HEART = (s = 14) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="#e0245e" aria-hidden="true">
    <path d="M12 20.5s-7.6-4.7-9.4-9.4C1.2 7.5 3.4 4 7 4c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.6 0 5.8 3.5 4.4 7.1-1.8 4.7-9.4 9.4-9.4 9.4z" />
  </svg>
);

// Sticker for pets with a video: a movie clapperboard with "Video" under it, outlined in white so it shows on any photo.
const CLAPPER = (
  <svg viewBox="0 0 64 82" aria-hidden="true">
    <path d="M8 27h48v29H8zM6.5 18.5l45-12L54.5 17l-45 12z" fill="#fff" stroke="#fff" strokeWidth="8" strokeLinejoin="round" />
    <rect x="8" y="27" width="48" height="29" rx="3" fill="#111" />
    <path d="M6.5 18.5l45-12L54.5 17l-45 12z" fill="#111" />
    <path d="M14 16.5l8-2.1 5.5 9.8-8 2.1zM30 12.2l8-2.1 5.5 9.8-8 2.1zM27 34.5v14l12-7z" fill="#fff" />
    <text x="32" y="76" textAnchor="middle" fontSize="18" fontWeight="800" fill="#111" stroke="#fff" strokeWidth="6" strokeLinejoin="round" paintOrder="stroke">Video</text>
  </svg>
);

// Counts come from the list query: likes(count) and stats:animal_stats(views).
export const likeCount = (a) => a.likes?.[0]?.count ?? 0;
export const viewCount = (a) => (Array.isArray(a.stats) ? a.stats[0]?.views : a.stats?.views) ?? 0;

export default function AnimalCard({ a, hideFoster = false }) {
  return (
    <div className="pcard">
      <Link href={`/animal/${a.code}`} style={{ display: "block" }}>
        <div className="ph">
          <CardPhotos photos={a.photos} name={a.name} />
          {a.video_url && <span className="clapper" role="img" aria-label="Has a video">{CLAPPER}</span>}
          {a.status === "soon" && <StatusChip status={a.status} />}
          {a.status === "adopted" && <AdoptedCorner />}
          <NewTag a={a} />
          {(likeCount(a) > 0 || viewCount(a) > 0) && (
            <span className="counts">
              {likeCount(a) > 0 && <span aria-label={`${likeCount(a)} hearts`}>{SMALL_HEART(12)}{likeCount(a)}</span>}
              {viewCount(a) > 0 && <span aria-label={`${viewCount(a)} views`}>{EYE(13)}{viewCount(a)}</span>}
            </span>
          )}
        </div>
        <div className="nm"><span>{a.name}</span><span>{a.code}</span></div>
        <div className="meta">{sexText(a.sex)} · {ageText(a)}</div>
      </Link>
      {a.foster && !hideFoster && (
        <Link href={`/foster/${a.foster_id}`} className="fos"><Avatar src={a.foster.photo_url} name={a.foster.name} size={18} /> Foster {a.foster.name}</Link>
      )}
    </div>
  );
}

// Pets with several photos get a photo strip on their card. A sideways swipe jumps to the
// next or previous photo (the photo doesn't follow the finger), and a swipe never counts as a
// tap; a plain tap still follows the card's link. Desktop gets small arrows on hover.
// Only the first photo loads with the list. The others wait for a swipe on that card, and from
// then on the next one is always loaded ahead.
function CardPhotos({ photos, name }) {
  const list = (photos || []).filter(Boolean);
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState(0); // furthest photo reached
  const touch = useRef(null);
  const swiped = useRef(false);
  if (list.length < 2) return list[0] ? <PetPhoto src={list[0]} alt={name} loading="lazy" /> : null;

  const show = (i) => {
    const n = Math.max(0, Math.min(list.length - 1, i));
    setAt(n);
    setSeen((s) => Math.max(s, n));
  };
  const last = seen > 0 ? seen + 1 : 0;
  const go = (e, step) => {
    e.preventDefault();
    e.stopPropagation();
    show(at + step);
  };
  const onTouchStart = (e) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
    swiped.current = false;
  };
  const onTouchEnd = (e) => {
    const s0 = touch.current;
    touch.current = null;
    if (!s0) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s0.x, dy = t.clientY - s0.y;
    if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) {
      swiped.current = true;
      show(dx < 0 ? at + 1 : at - 1);
    }
  };
  // A swipe that ends on the card must not also open the profile.
  const onClickCapture = (e) => {
    if (swiped.current) { e.preventDefault(); e.stopPropagation(); swiped.current = false; }
  };

  return (
    <>
      <div className="ph-rail" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onClickCapture={onClickCapture}>
        <div className="ph-track" style={{ transform: `translateX(${-at * 100}%)` }}>
          {list.map((src, i) => (i <= last
            ? <PetPhoto key={src + i} src={src} alt={i === 0 ? name : `${name}, photo ${i + 1}`} loading={i === 0 ? "lazy" : "eager"} draggable={false} />
            : <span key={src + i} />
          ))}
        </div>
      </div>
      {at > 0 && <button type="button" className="ph-arrow prev" aria-label="Previous photo" onClick={(e) => go(e, -1)}>‹</button>}
      {at < list.length - 1 && <button type="button" className="ph-arrow next" aria-label="Next photo" onClick={(e) => go(e, 1)}>›</button>}
      <span className="ph-dots" aria-hidden="true">
        {list.map((_, i) => <span key={i} className={i === at ? "on" : ""} />)}
      </span>
    </>
  );
}
