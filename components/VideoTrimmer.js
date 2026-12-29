"use client";
import { useEffect, useRef, useState } from "react";
import { Sheet } from "./ui";
import { CLIP_SECONDS, makeClip, stills } from "@/lib/video";
import "./video.css";

const ZOOM = 20; // seconds shown in the close-up strip of a long video
const FRAMES = 8;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// Pick the best 5 seconds of a video. Long videos get two strips: the whole video to find
// the right part, and a close-up of the 20 seconds around it to place the box exactly.
export default function VideoTrimmer({ file, opened, onDone, onFail, onClose }) {
  const { duration } = opened;
  const len = Math.min(CLIP_SECONDS, duration);
  const long = duration > ZOOM * 1.5;
  const [start, setStart] = useState(0);
  const [zoom, setZoom] = useState(0); // where the close-up strip begins
  const [progress, setProgress] = useState(null);
  const video = useRef(null);
  const at = useRef(0);
  const cancel = useRef(null);
  const closed = useRef(false);

  useEffect(() => {
    closed.current = false;
    const src = URL.createObjectURL(file);
    const v = video.current;
    v.muted = true;
    v.src = src;
    v.play().catch(() => {});
    return () => {
      closed.current = true;
      cancel.current?.();
      v.removeAttribute("src");
      URL.revokeObjectURL(src);
    };
  }, [file]);

  const move = (s) => {
    const n = clamp(s, 0, duration - len);
    at.current = n;
    setStart(n);
    if (video.current) video.current.currentTime = n;
    return n;
  };
  const centre = (s) => setZoom(clamp(s + len / 2 - ZOOM / 2, 0, duration - ZOOM));
  // Loop only the chosen seconds.
  const loop = () => {
    const v = video.current;
    if (v && !v.seeking && (v.currentTime >= at.current + len || v.currentTime < at.current - 0.3)) v.currentTime = at.current;
  };
  const again = () => { const v = video.current; if (v) { v.currentTime = at.current; v.play().catch(() => {}); } };

  async function use() {
    setProgress(0);
    try {
      const clip = await makeClip(opened, start, len, {
        onProgress: (p) => !closed.current && setProgress(p),
        onStart: (stop) => { cancel.current = () => Promise.resolve(stop()).catch(() => {}); },
      });
      cancel.current = null;
      if (!closed.current) onDone(clip);
    } catch {
      cancel.current = null;
      if (!closed.current) onFail("Couldn't shrink that video here. Try a different one, or another phone.");
    }
  }

  const busy = progress !== null;
  const strip = { start, len, disabled: busy, opened };
  return (
    <Sheet
      title={duration > len ? `Pick the best ${CLIP_SECONDS} seconds` : "Your video"}
      onClose={onClose}
      footer={<button type="button" className="btn block" disabled={busy} onClick={use}>{busy ? "Making it smaller…" : "Use this clip"}</button>}
    >
      <video ref={video} className="trim-video" muted playsInline onTimeUpdate={loop} onEnded={again} />
      {long && (
        <>
          <div className="trim-label"><b>Find the part you like</b><span>{clock(start)} of {clock(duration)}</span></div>
          <Strip {...strip} from={0} span={duration} label="Find the part you like" step={5} onMove={(s) => centre(move(s))} />
          <div className="trim-label"><b>Fine-tune</b></div>
        </>
      )}
      {duration > len && (
        <Strip {...strip} from={long ? zoom : 0} span={long ? ZOOM : duration} label={`Where the ${CLIP_SECONDS} seconds start`} step={0.2} onMove={move} />
      )}
      {busy
        ? <div className="trim-bar" role="progressbar" aria-label="Making it smaller" aria-valuenow={Math.round(progress * 100)}><i style={{ width: `${progress * 100}%` }} /></div>
        : <p className="hint">{duration > len ? "Drag the box. " : ""}The sound is removed.</p>}
    </Sheet>
  );
}

// A row of stills with a box on the chosen seconds. Drag the box, or tap anywhere to jump there.
function Strip({ opened, from, span, start, len, step, label, disabled, onMove }) {
  const box = useRef(null);
  const drag = useRef(null);
  const [pics, setPics] = useState([]);

  useEffect(() => {
    let stop = false;
    const made = [];
    const t = setTimeout(async () => {
      try {
        const times = Array.from({ length: FRAMES }, (_, i) => from + (span * (i + 0.5)) / FRAMES);
        const next = [];
        for await (const blob of stills(opened, times)) {
          if (stop) return;
          const src = blob && URL.createObjectURL(blob);
          if (src) made.push(src);
          next.push(src);
          setPics([...next]);
        }
      } catch {} // the strip still works without pictures
    }, 200);
    return () => { stop = true; clearTimeout(t); made.forEach((u) => URL.revokeObjectURL(u)); };
  }, [opened, from, span]);

  const last = from + span - len;
  const put = (s) => onMove(clamp(s, from, last));
  const timeAt = (e) => { const r = box.current.getBoundingClientRect(); return from + ((e.clientX - r.left) / r.width) * span; };
  const down = (e) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const t = timeAt(e);
    const inside = t >= start && t <= start + len;
    drag.current = inside ? t - start : len / 2;
    if (!inside) put(t - len / 2);
  };
  const key = (e) => {
    const d = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[e.key];
    if (!d || disabled) return;
    e.preventDefault();
    put(start + d);
  };
  return (
    <div ref={box} className="trim-strip" role="slider" tabIndex={0} aria-label={label} aria-valuemin={Math.round(from)} aria-valuemax={Math.round(last)} aria-valuenow={Math.round(start * 10) / 10} aria-valuetext={`${start.toFixed(1)} seconds`} aria-disabled={disabled}
      onPointerDown={down} onPointerMove={(e) => drag.current !== null && !disabled && put(timeAt(e) - drag.current)} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onKeyDown={key}>
      <div className="trim-pics">{Array.from({ length: FRAMES }, (_, i) => (pics[i] ? <img key={i} src={pics[i]} alt="" draggable={false} /> : <span key={i} />))}</div>
      {/* In a very long video 5 seconds is thinner than a finger, so the box keeps a minimum width. */}
      <div className="trim-box" style={{ left: `clamp(0px, ${((start + len / 2 - from) / span) * 100}% - max(14px, ${(len / span) * 50}%), 100% - max(28px, ${(len / span) * 100}%))`, width: `max(28px, ${(len / span) * 100}%)` }} />
    </div>
  );
}
