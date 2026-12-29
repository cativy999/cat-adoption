"use client";
import { useEffect, useRef } from "react";
import "./video.css";

const svg = (d, s) => <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={d} /></svg>;
export const PLAY = (s = 18) => svg("M8 5.5v13l11-6.5z", s);
export const PAUSE = (s = 18) => svg("M7 5h3.5v14H7zM13.5 5H17v14h-3.5z", s);

// People who asked for less motion, or to save data, start with the video paused.
export const startPaused = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches || Boolean(navigator.connection?.saveData);

// The video's place in the photo strip. The still shows first; the video itself is only
// downloaded once someone actually reaches it, and stops when they move on.
export default function PetVideo({ src, poster, name, show, playing, onStill, onBlocked }) {
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (!playing) { v.pause(); return; }
    v.muted = true; // iPhones only start a video by themselves when it's silent
    if (!v.getAttribute("src")) v.src = src;
    let gone = false;
    v.play().catch((e) => { if (!gone && e.name === "NotAllowedError") onBlocked(); }); // e.g. Low Power Mode
    return () => { gone = true; };
  }, [playing, src]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {show && poster && <img src={poster} alt="" onLoad={onStill} onError={onStill} />}
      <video ref={ref} className="pet-video" muted loop playsInline preload="none" aria-label={`Video of ${name}`} />
    </>
  );
}
