"use client";
// Pet confetti: cat heads, dog heads, paws, dots and squiggles burst from a point.
const INK = "#2a2140";
const COLORS = ["#f7d84a", "#f48fb1", "#4a8fe7", "#5cbf6a", "#f5a742"];
const SHAPES = {
  cat: (c) => `<path d="M4.5 10 L5.5 2.8 L10 7 H14 L18.5 2.8 L19.5 10 Q21 20 12 20.5 Q3 20 4.5 10Z" fill="${c}"/><circle cx="9.3" cy="12.5" r="1" fill="${INK}" stroke="none"/><circle cx="14.7" cy="12.5" r="1" fill="${INK}" stroke="none"/>`,
  dog: (c) => `<ellipse cx="5" cy="10" rx="2.6" ry="5" transform="rotate(20 5 10)" fill="${c}"/><ellipse cx="19" cy="10" rx="2.6" ry="5" transform="rotate(-20 19 10)" fill="${c}"/><circle cx="12" cy="12.5" r="7" fill="${c}"/><circle cx="9.5" cy="11.5" r=".9" fill="${INK}" stroke="none"/><circle cx="14.5" cy="11.5" r=".9" fill="${INK}" stroke="none"/><ellipse cx="12" cy="15" rx="1.6" ry="1.1" fill="${INK}" stroke="none"/>`,
  paw: (c) => `<ellipse cx="6" cy="10" rx="2" ry="2.6" transform="rotate(-20 6 10)" fill="${c}"/><ellipse cx="9.8" cy="5.8" rx="2" ry="2.7" fill="${c}"/><ellipse cx="14.2" cy="5.8" rx="2" ry="2.7" fill="${c}"/><ellipse cx="18" cy="10" rx="2" ry="2.6" transform="rotate(20 18 10)" fill="${c}"/><path d="M12 11.2c-3.4 0-7.2 4.6-7.2 7.6 0 2 1.5 2.9 3.2 2.9 1.6 0 2.6-.9 4-.9s2.4.9 4 .9c1.7 0 3.2-.9 3.2-2.9 0-3-3.8-7.6-7.2-7.6z" fill="${c}"/>`,
  dot: (c) => `<circle cx="12" cy="12" r="4" fill="${c}"/>`,
  squig: () => `<path d="M4 14 Q8 6 12 12 T20 10" fill="none"/>`,
};
const MIX = ["cat", "dog", "paw", "cat", "dog", "paw", "dot", "dot", "squig", "cat", "paw", "dog", "dot", "squig", "cat", "dog", "paw", "dot", "squig", "paw"];

// up: fan out upward (for a button at the bottom of the screen).
export function burst(x, y, { count = 20, spread = 150, loop = false, up = false } = {}) {
  if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return [];
  const layer = document.createElement("div");
  layer.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:0;height:0;pointer-events:none;z-index:200`;
  document.body.appendChild(layer);
  const anims = [];
  const pile = new Set();
  while (pile.size < Math.min(5, count)) pile.add(Math.floor(Math.random() * count));
  for (let i = 0; i < count; i++) {
    const kind = MIX[i % MIX.length];
    const color = COLORS[i % COLORS.length];
    const size = kind === "dot" ? 18 : kind === "squig" ? 24 : 26 + (i % 3) * 4;
    const u = i / count + Math.random() * 0.04;
    const a = up ? -Math.PI / 2 + (u - 0.5) * Math.PI * 0.8 : u * Math.PI * 2;
    const r = spread * (0.5 + Math.random() * 0.7); // some go much farther than others
    const tx = Math.cos(a) * r, ty = Math.sin(a) * r;
    const rot = (Math.random() - 0.5) * 70;
    // fill "both": hidden during its delay and gone after it fades, so no piece
    // snaps back to the middle while slower pieces finish.
    const ja = Math.random() * Math.PI * 2, jr = 4 + Math.random() * 16;
    const jx = Math.cos(ja) * jr, jy = Math.sin(ja) * jr;
    const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    el.setAttribute("viewBox", "0 0 24 24");
    el.setAttribute("width", size); el.setAttribute("height", size);
    el.setAttribute("stroke", INK); el.setAttribute("stroke-width", "1.7"); el.setAttribute("stroke-linecap", "round"); el.setAttribute("stroke-linejoin", "round");
    el.style.cssText = `position:absolute;left:${-size / 2}px;top:${-size / 2}px;overflow:visible`;
    el.innerHTML = SHAPES[kind](color);
    layer.appendChild(el);
    // Only a few pieces show in the starting pile; the rest pop out mid-burst.
    const start = pile.has(i)
      ? [
          { transform: `translate(${jx}px,${jy}px) scale(0) rotate(${rot * 2}deg)`, opacity: 1, easing: "cubic-bezier(.3,1.6,.6,1)" },
          { transform: `translate(${jx}px,${jy}px) scale(1) rotate(${rot * 1.5}deg)`, opacity: 1, offset: 0.1 },
          { transform: `translate(${jx * 1.1}px,${jy * 1.1}px) scale(1) rotate(${rot * 1.4}deg)`, opacity: 1, offset: 0.16, easing: "cubic-bezier(.2,.8,.2,1)" },
        ]
      : [
          { transform: `translate(0px,0px) scale(.3) rotate(${rot * 2}deg)`, opacity: 0 },
          { transform: `translate(0px,0px) scale(.3) rotate(${rot * 2}deg)`, opacity: 0, offset: 0.15, easing: "cubic-bezier(.2,.8,.2,1)" },
          { transform: `translate(${tx * 0.35}px,${ty * 0.35}px) scale(1) rotate(${rot * 1.4}deg)`, opacity: 1, offset: 0.22, easing: "cubic-bezier(.2,.8,.2,1)" },
        ];
    const an = el.animate([
      ...start,
      { transform: `translate(${tx}px,${ty}px) scale(1) rotate(${rot}deg)`, opacity: 1, offset: 0.42 },
      { transform: `translate(${tx * 1.03}px,${ty * 1.03 + 14}px) scale(1) rotate(${rot * 0.8}deg)`, opacity: 1, offset: 0.8 },
      { transform: `translate(${tx * 1.05}px,${ty * 1.05 + 24}px) scale(.9) rotate(${rot * 0.7}deg)`, opacity: 0 },
    ], { duration: 2600 + Math.random() * 1400, iterations: loop ? Infinity : 1, delay: Math.random() * 150, fill: loop ? "none" : "both" }); // each piece at its own speed
    anims.push(an);
  }
  if (!loop) Promise.all(anims.map((a) => a.finished)).then(() => layer.remove());
  return anims;
}
