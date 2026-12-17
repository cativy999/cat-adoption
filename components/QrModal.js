"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Icon, useScrollLock } from "./ui";
import CatLottie from "./CatLottie";

export const QR_ICON = (s = 20) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2" />
    <rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2" />
    <rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2" />
    <path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM18 14h2.5M14 18v2.5" />
  </svg>
);

// Black paw print shown between the QR code and the pet's name.
// Toes + pad as ellipses in a 24x24 box (also drawn on the saved image).
const PAW_SHAPES = [
  [5, 9.2, 2.3, 3.1, -20], [9.4, 5.2, 2.4, 3.3, -8], [14.6, 5.2, 2.4, 3.3, 8], [19, 9.2, 2.3, 3.1, 20],
];
const PAW_PAD = "M12 11.2c-3.4 0-7.2 4.6-7.2 7.6 0 2 1.5 2.9 3.2 2.9 1.6 0 2.6-.9 4-.9s2.4.9 4 .9c1.7 0 3.2-.9 3.2-2.9 0-3-3.8-7.6-7.2-7.6z";
export const Paw = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="#111" aria-hidden="true">
    {PAW_SHAPES.map(([cx, cy, rx, ry, r]) => <ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${r} ${cx} ${cy})`} />)}
    <path d={PAW_PAD} />
  </svg>
);

export const SITE = "https://cat-adoption-petsmart.vercel.app";
const OPTS = { errorCorrectionLevel: "M", margin: 2, color: { dark: "#000000", light: "#ffffff" } };

// Pop-up with the pet's QR code, name and ID. Tap outside or × to close.
export default function QrModal({ name, code, url: siteUrl, hint, onClose }) {
  useScrollLock(true);
  const [src, setSrc] = useState("");
  // Always point at the live site, so codes made on a preview or on a
  // phone's local copy still open for whoever scans them.
  const url = siteUrl || `${SITE}/animal/${code}`;

  useEffect(() => {
    QRCode.toDataURL(url, { ...OPTS, width: 560 }).then(setSrc).catch(() => {});
  }, [url]);
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  // A printable card: QR on top, name and ID underneath.
  async function save() {
    const W = 720, pad = 60, qr = W - pad * 2;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = pad + qr + 225;
    const g = c.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    const img = new Image();
    img.src = await QRCode.toDataURL(url, { ...OPTS, width: qr });
    await img.decode();
    g.drawImage(img, pad, pad, qr, qr);
    g.fillStyle = "#000";
    g.textAlign = "center";
    g.font = "700 56px system-ui, -apple-system, sans-serif";
    // Paw centered under the QR code, then the name.
    const P = 44, px = (W - P) / 2, py = pad + qr + 14, k = P / 24;
    g.fillStyle = "#111";
    g.save(); g.translate(px, py); g.scale(k, k);
    PAW_SHAPES.forEach(([cx, cy, rx, ry, r]) => { g.beginPath(); g.ellipse(cx, cy, rx, ry, (r * Math.PI) / 180, 0, Math.PI * 2); g.fill(); });
    g.fill(new Path2D(PAW_PAD));
    g.restore();
    g.fillStyle = "#000";
    g.fillText(name, W / 2, pad + qr + 120, W - pad * 2);
    if (code) {
      g.fillStyle = "#555";
      g.font = "600 36px system-ui, -apple-system, sans-serif";
      g.fillText(`ID · ${code}`, W / 2, pad + qr + 172);
    }
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `${name}${code ? `-${code}` : ""}-qr.png`.replace(/\s+/g, "-");
    a.click();
  }

  return (
    <div className="scrim qr-scrim" onClick={onClose}>
      <div className="qr-card" role="dialog" aria-modal="true" aria-label={`QR code for ${name}`} onClick={(e) => e.stopPropagation()}>
        <button className="icon qr-x" onClick={onClose} aria-label="Close">{Icon.close()}</button>
        {code ? (
          <>
            <div className="qr-img">{src ? <img src={src} alt={`QR code linking to ${name}'s page`} /> : null}</div>
            <div className="qr-paw"><Paw size={28} /></div>
            <div className="qr-name">{name}</div>
          </>
        ) : (
          <>
            <CatLottie size={150} />
            <div className="qr-name" style={{ marginTop: 0 }}>{name}</div>
            <div className="qr-img">{src ? <img src={src} alt={`QR code linking to ${name}`} /> : null}</div>
          </>
        )}
        {code && <div className="qr-id">ID · {code}</div>}
        <p className="qr-hint">{hint || <>Scan with a phone camera to open {name}&apos;s page.</>}</p>
        <button className="btn soft block" onClick={save}>Save image</button>
      </div>
    </div>
  );
}
