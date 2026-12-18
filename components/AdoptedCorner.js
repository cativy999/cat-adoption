// Scalloped red "ADOPTED" badge with a house-heart, in the bottom-right corner of a pet photo.
// Drawn as a scalloped circle centered on the corner, so only a quarter shows.
// pop: grows out of the corner (used right after the foster marks the pet adopted).
// House icon: Bootstrap Icons "house-heart" (MIT).
const N = 22, R = 92, C = 100;
const pt = (k) => {
  const t = (k / N) * Math.PI * 2;
  return `${(C + R * Math.cos(t)).toFixed(2)} ${(C + R * Math.sin(t)).toFixed(2)}`;
};
const BUMP = (((2 * Math.PI * R) / N / 2) * 1.08).toFixed(2);
const SCALLOP = `M${pt(0)}` + Array.from({ length: N }, (_, k) => ` A${BUMP} ${BUMP} 0 0 0 ${pt(k + 1)}`).join("") + "Z";

export default function AdoptedCorner({ pop = false }) {
  return (
    <div className={"adopted-corner" + (pop ? " pop" : "")} role="img" aria-label="Adopted">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d={SCALLOP} fill="var(--adopted)" />
        <text className="ac-in" x="63" y="55" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="800" letterSpacing=".2">ADOPTED</text>
        <svg className="ac-in" x="51.5" y="63" width="23" height="23" viewBox="0 0 16 16" fill="#fff">
          <path d="M8 6.982C9.664 5.309 13.825 8.236 8 12 2.175 8.236 6.336 5.309 8 6.982" />
          <path d="M8.707 1.5a1 1 0 0 0-1.414 0L.646 8.146a.5.5 0 0 0 .708.707L2 8.207V13.5A1.5 1.5 0 0 0 3.5 15h9a1.5 1.5 0 0 0 1.5-1.5V8.207l.646.646a.5.5 0 0 0 .708-.707L13 5.793V2.5a.5.5 0 0 0-.5-.5h-1a.5.5 0 0 0-.5.5v1.293zM13 7.207V13.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V7.207l5-5z" />
        </svg>
      </svg>
    </div>
  );
}
