"use client";
import { useEffect, useRef } from "react";

// The moving cat (LottieFiles "Cat Movement"). Loads the player only when shown.
export default function CatLottie({ size = 120 }) {
  const box = useRef(null);
  useEffect(() => {
    let anim, gone = false;
    import("lottie-web/build/player/lottie_light").then(({ default: lottie }) => {
      if (gone || !box.current) return;
      anim = lottie.loadAnimation({ container: box.current, renderer: "svg", loop: true, autoplay: true, path: "/lottie/cat.json" });
    });
    return () => { gone = true; anim?.destroy(); };
  }, []);
  return <div ref={box} aria-hidden="true" style={{ width: size, height: size * (590 / 802), margin: "0 auto" }} />;
}
