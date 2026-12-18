// Scalloped "ADOPTED" badge that sits in the bottom-right corner of a pet photo.
// pop: grows out of the corner (used right after the foster marks the pet adopted).
// The scallop (public/adopted-scallop.png) is Pei's artwork, centered on the corner so a
// quarter shows. House icon: Bootstrap Icons "house-heart" (MIT).
export default function AdoptedCorner({ pop = false }) {
  return (
    <div className={"adopted-corner" + (pop ? " pop" : "")} role="img" aria-label="Adopted">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <image href="/adopted-scallop.png" x="6" y="6" width="188" height="188" />
        <text className="ac-in" x="56" y="59" transform="rotate(-24 56 59)" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="800" letterSpacing=".5">ADOPTED</text>
        <svg className="ac-in" x="66" y="65" width="25" height="25" viewBox="0 0 16 16" fill="#fff">
          <path d="M8 6.982C9.664 5.309 13.825 8.236 8 12 2.175 8.236 6.336 5.309 8 6.982" />
          <path d="M8.707 1.5a1 1 0 0 0-1.414 0L.646 8.146a.5.5 0 0 0 .708.707L2 8.207V13.5A1.5 1.5 0 0 0 3.5 15h9a1.5 1.5 0 0 0 1.5-1.5V8.207l.646.646a.5.5 0 0 0 .708-.707L13 5.793V2.5a.5.5 0 0 0-.5-.5h-1a.5.5 0 0 0-.5.5v1.293zM13 7.207V13.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V7.207l5-5z" />
        </svg>
      </svg>
    </div>
  );
}
