"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Avatar, StatusChip } from "./ui";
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

// Counts come from the list query: likes(count) and stats:animal_stats(views).
export const likeCount = (a) => a.likes?.[0]?.count ?? 0;
export const viewCount = (a) => (Array.isArray(a.stats) ? a.stats[0]?.views : a.stats?.views) ?? 0;

export default function AnimalCard({ a, hideFoster = false }) {
  return (
    <div className="pcard">
      <Link href={`/animal/${a.code}`} style={{ display: "block" }}>
        <div className="ph">
          <CardPhotos photos={a.photos} name={a.name} />
          {a.status === "soon" && <StatusChip status={a.status} />}
          {a.status === "adopted" && <span className="adopted-tag">Adopted</span>}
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

// Pets with several photos get a swipeable strip on their card. Native scroll-snap does the
// swiping, so a swipe never counts as a tap; a plain tap still follows the card's link.
// Desktop gets small arrows on hover. One photo (or none) renders exactly as before.
function CardPhotos({ photos, name }) {
  const list = (photos || []).filter(Boolean);
  const rail = useRef(null);
  const [at, setAt] = useState(0);
  if (list.length < 2) return list[0] ? <img src={list[0]} alt={name} loading="lazy" /> : null;

  const onScroll = () => {
    const el = rail.current;
    if (el) setAt(Math.round(el.scrollLeft / el.clientWidth));
  };
  const go = (e, step) => {
    e.preventDefault();
    e.stopPropagation();
    const el = rail.current;
    if (el) el.scrollTo({ left: (at + step) * el.clientWidth, behavior: "smooth" });
  };

  return (
    <>
      <div className="ph-rail" ref={rail} onScroll={onScroll}>
        {list.map((src, i) => (
          <img key={src + i} src={src} alt={i === 0 ? name : `${name}, photo ${i + 1}`} loading="lazy" draggable={false} />
        ))}
      </div>
      {at > 0 && <button type="button" className="ph-arrow prev" aria-label="Previous photo" onClick={(e) => go(e, -1)}>‹</button>}
      {at < list.length - 1 && <button type="button" className="ph-arrow next" aria-label="Next photo" onClick={(e) => go(e, 1)}>›</button>}
      <span className="ph-dots" aria-hidden="true">
        {list.map((_, i) => <span key={i} className={i === at ? "on" : ""} />)}
      </span>
    </>
  );
}
