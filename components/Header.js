"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth, canAdd } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { Avatar, Icon, useScrollLock } from "./ui";
import Logo from "./Logo";
import QrModal, { QR_ICON, SITE } from "./QrModal";

export default function Header({ back, line = false, title, backOnly = false }) {
  const [open, setOpen] = useState(false);
  const [qr, setQr] = useState(false);
  useScrollLock(open);
  const { user, profile } = useAuth();
  const router = useRouter();
  // From a shared link there's no earlier page of ours to go back to, so offer the listing instead.
  const [fromSite, setFromSite] = useState(false);
  useEffect(() => { setFromSite(Boolean(window.__inSite) && window.location.pathname !== window.__entryPath); }, []);
  const [sharedSite, setSharedSite] = useState(false);
  const name = profile?.name || "";
  const role = profile ? [profile.is_foster || profile.is_admin ? "Foster" : null, profile.is_admin ? "Admin" : null].filter(Boolean).join(" · ") || "Member" : "";

  async function logout() {
    await supabase?.auth.signOut({ scope: "local" }); // this device only
    setOpen(false);
    router.push("/");
  }

  async function shareSite() {
    const url = window.location.origin;
    const data = { title: "Foster to Forever", text: "Adoptable kittens & puppies from our volunteer fosters. Meet them at PetSmart Hawthorne & Redondo.", url };
    try {
      if (navigator.share) return await navigator.share(data);
      await navigator.clipboard.writeText(url);
      setSharedSite(true);
      setTimeout(() => setSharedSite(false), 1800);
    } catch {}
  }

  return (
    <>
      <header className={"hdr" + (line ? " line" : "")}>
        <div className="hdr-left">
          {back && backOnly ? (
            fromSite ? (
              <button className="back-btn" onClick={() => router.back()}>
                {Icon.back(22)}<span>Back</span>
              </button>
            ) : (
              <Link className="back-btn" href={back}>
                {Icon.back(22)}<span>Foster to Forever</span>
              </Link>
            )
          ) : (
            <>
              {back && (
                <button className="icon" style={{ marginLeft: -12 }} onClick={() => (window.history.length > 1 ? router.back() : router.push(back))} aria-label="Back">
                  {Icon.back()}
                </button>
              )}
              <Link href="/" className="brand" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>{!title && <Logo size={20} />}{title || "Foster to Forever"}</Link>
            </>
          )}
        </div>
        <div className="hdr-right">
          <nav className="dlinks" aria-label="Main">
            <Link href="/list/kittens">Kittens</Link>
            <Link href="/list/puppies">Puppies</Link>
            {user ? null : <Link href="/login">Log in</Link>}
          </nav>
          {canAdd(profile) && (
            <>
              <Link href="/add" className="btn add-animal add-pill" aria-label="Add an animal">{Icon.plus(18)} Add<span className="ic" aria-hidden="true">{Icon.cat(16)}{Icon.dog(16)}</span></Link>
              <Link href="/add" className="icon add-round" aria-label="Add an animal" style={{ background: "#000", color: "#fff", width: 36, height: 36 }}>{Icon.plus(20)}</Link>
            </>
          )}
          {user && (
            <Link href="/profile" aria-label="My profile" style={{ display: "flex" }}>
              <Avatar src={profile?.photo_url} name={name} size={32} />
            </Link>
          )}
          <button className="icon" onClick={() => setOpen(true)} aria-label="Menu">{Icon.menu()}</button>
        </div>
      </header>

      {open && (
        <div className="menu" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="hdr">
            <span className="brand" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Logo size={20} />Foster to Forever</span>
            <button className="icon" onClick={() => setOpen(false)} aria-label="Close menu">{Icon.close()}</button>
          </div>
          {user ? (
            <div style={{ padding: "12px 24px 20px", display: "flex", alignItems: "center", gap: 14, borderBottom: "1px solid var(--line)" }}>
              <Avatar src={profile?.photo_url} name={name} size={56} />
              <div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>{name || "Me"}</div>
                <div style={{ fontSize: 13, color: "var(--soft)" }}>{role}</div>
              </div>
            </div>
          ) : (
            <div style={{ padding: "12px 24px 20px", borderBottom: "1px solid var(--line)" }}>
              <div style={{ fontSize: 15, color: "var(--soft)", lineHeight: 1.5 }}>Log in to comment and message fosters.</div>
              <Link className="btn" href="/login" style={{ marginTop: 14 }} onClick={() => setOpen(false)}>Log in</Link>
            </div>
          )}
          {canAdd(profile) && (
            <div style={{ padding: "16px 24px 4px" }}>
              <Link href="/add" className="btn block" onClick={() => setOpen(false)} style={{ gap: 10 }}>
                {Icon.plus(20)} Add<span style={{ display: "inline-flex", gap: 2 }} aria-hidden="true">{Icon.cat(18)}{Icon.dog(18)}</span>
              </Link>
            </div>
          )}
          <nav style={{ padding: "8px 24px", display: "flex", flexDirection: "column" }} onClick={(e) => e.target.closest("a") && setOpen(false)}>
            <Link href="/">Home</Link>
            <Link href="/list/kittens">Kittens</Link>
            <Link href="/list/puppies">Puppies</Link>
            {user && <Link href="/profile">{canAdd(profile) ? "My animals & profile" : "My profile"}</Link>}
            {profile?.is_admin && <Link href="/admin">Admin</Link>}
            {user && (
              <button onClick={logout} style={{ fontSize: 16, color: "var(--soft)", fontWeight: 500, borderBottom: 0 }}>Log out</button>
            )}
          </nav>
          <div className="menu-share" style={{ padding: "8px 24px 24px" }}>
            <button className="btn soft block" onClick={shareSite} style={{ gap: 10 }}>
              {Icon.share(18)} {sharedSite ? "Link copied!" : "Share Foster to Forever"}
            </button>
            <button className="btn soft qr-open" onClick={() => setQr(true)} aria-label="Show QR code for Foster to Forever">{QR_ICON(22)}</button>
          </div>
        </div>
      )}
      {qr && <QrModal name="Foster to Forever" url={SITE} hint="Scan with a phone camera to open Foster to Forever." onClose={() => setQr(false)} />}
    </>
  );
}
