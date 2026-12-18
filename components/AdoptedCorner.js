// Scalloped "ADOPTED" badge that sits in the bottom-right corner of a pet photo.
// pop: grows out of the corner (used right after the foster marks the pet adopted).
// Drawn as a scalloped circle centered on the corner, so only a quarter shows.
const N = 32, R = 92, C = 100;
const pt = (k) => {
  const t = (k / N) * Math.PI * 2;
  return [(C + R * Math.cos(t)).toFixed(2), (C + R * Math.sin(t)).toFixed(2)];
};
const bump = ((2 * Math.PI * R) / N / 2) * 1.08;
const SCALLOP = `M${pt(0).join(" ")}` + Array.from({ length: N }, (_, k) => ` A${bump.toFixed(2)} ${bump.toFixed(2)} 0 0 0 ${pt(k + 1).join(" ")}`).join("") + "Z";

export default function AdoptedCorner({ pop = false }) {
  return (
    <div className={"adopted-corner" + (pop ? " pop" : "")} role="img" aria-label="Adopted">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d={SCALLOP} fill="var(--adopted)" />
        <text className="ac-in" x="57" y="60" transform="rotate(-24 57 60)" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="800" letterSpacing=".5">ADOPTED</text>
        <g className="ac-in" transform="translate(66 68)" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
          <path d="M2 11 L12 2 L22 11 M5 8.5 V22 H19 V8.5" />
          <path d="M12 19.5c-.4-.4-4.2-3-4.2-5.6 0-1.4 1-2.3 2.1-2.3.9 0 1.6.5 2.1 1.2.5-.7 1.2-1.2 2.1-1.2 1.1 0 2.1.9 2.1 2.3 0 2.6-3.8 5.2-4.2 5.6z" fill="#fff" strokeWidth="1" />
        </g>
      </svg>
    </div>
  );
}
