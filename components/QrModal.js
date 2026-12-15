"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Icon, useScrollLock } from "./ui";

export const QR_ICON = (s = 20) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2" />
    <rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2" />
    <rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2" />
    <path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM18 14h2.5M14 18v2.5" />
  </svg>
);

// Little pixel paw, same blocky style as the logo. "#" = filled pixel.
const PAW_ROWS = [
  ".##...##.",
  ".##...##.",
  ".........",
  "##.....##",
  "##.###.##",
  "..#####..",
  ".#######.",
  ".#######.",
  "..##.##..",
];
const PAW_COLOR = "#e0245e";
const PAW_PX = PAW_ROWS.flatMap((r, y) => [...r].map((c, x) => (c === "#" ? [x, y] : null)).filter(Boolean));
export const PixelPaw = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true">
    {PAW_PX.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={PAW_COLOR} />)}
  </svg>
);

export const SITE = "https://cat-adoption-petsmart.vercel.app";
const OPTS = { errorCorrectionLevel: "M", margin: 2, color: { dark: "#000000", light: "#ffffff" } };

// Pop-up with the pet's QR code, name and ID. Tap outside or × to close.
export default function QrModal({ name, code, onClose }) {
  useScrollLock(true);
  const [src, setSrc] = useState("");
  // Always point at the live site, so codes made on a preview or on a
  // phone's local copy still open for whoever scans them.
  const url = `${SITE}/animal/${code}`;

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
    c.height = pad + qr + 190;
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
    // Name with the pixel paw right after it, centered together.
    const paw = 36, gap = 14, nameY = pad + qr + 80;
    const nameW = Math.min(g.measureText(name).width, W - pad * 2 - paw - gap);
    const left = (W - (nameW + gap + paw)) / 2;
    g.textAlign = "left";
    g.fillText(name, left, nameY, nameW);
    const cell = paw / 9, top = nameY - 40;
    g.fillStyle = PAW_COLOR;
    PAW_PX.forEach(([x, y]) => g.fillRect(Math.round(left + nameW + gap + x * cell), Math.round(top + y * cell), Math.ceil(cell), Math.ceil(cell)));
    g.textAlign = "center";
    g.fillStyle = "#555";
    g.font = "600 36px system-ui, -apple-system, sans-serif";
    g.fillText(`ID · ${code}`, W / 2, pad + qr + 135);
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `${name}-${code}-qr.png`.replace(/\s+/g, "-");
    a.click();
  }

  return (
    <div className="scrim qr-scrim" onClick={onClose}>
      <div className="qr-card" role="dialog" aria-modal="true" aria-label={`QR code for ${name}`} onClick={(e) => e.stopPropagation()}>
        <button className="icon qr-x" onClick={onClose} aria-label="Close">{Icon.close()}</button>
        <div className="qr-img">{src ? <img src={src} alt={`QR code linking to ${name}'s page`} /> : null}</div>
        <div className="qr-name">{name}<PixelPaw size={18} /></div>
        <div className="qr-id">ID · {code}</div>
        <p className="qr-hint">Scan with a phone camera to open {name}&apos;s page.</p>
        <button className="btn soft block" onClick={save}>Save image</button>
      </div>
    </div>
  );
}
