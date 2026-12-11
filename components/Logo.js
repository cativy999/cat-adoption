const HEART = [
  "..ooo...ooo..",
  ".offfo.offfo.",
  "offfffoffwwfo",
  "offfffffffwfo",
  "offffffffffffo".slice(0, 12) + "o",
  ".offfffffffo.",
  "..offfffffo..",
  "...offfffo...",
  "....offfo....",
  ".....ofo.....",
  "......o......",
];
const COL = { o: "#000", f: "#2b2b2b", w: "#fff" };

// Pixel heart logo. Kept as data so it stays crisp at any size.
export default function Logo({ size = 22 }) {
  const rects = [];
  HEART.forEach((r, y) => [...r].forEach((c, x) => COL[c] && rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={COL[c]} />)));
  return (
    <svg width={size} height={(size * 11) / 13} viewBox="0 0 13 11" shapeRendering="crispEdges" aria-hidden="true" style={{ display: "block", flex: "none" }}>
      {rects}
    </svg>
  );
}
