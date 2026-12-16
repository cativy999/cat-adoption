import Link from "next/link";
import Header from "@/components/Header";
import { adminDb } from "@/lib/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Waiting list · Foster to Forever", robots: { index: false } };

export default async function Confirm({ searchParams }) {
  const { t } = await searchParams;
  let ok = false;
  if (/^[0-9a-f-]{36}$/i.test(t || "")) {
    try {
      const db = adminDb();
      const { data } = await db.from("waitlist").select("id,confirmed_at").eq("token", t).maybeSingle();
      if (data) {
        if (!data.confirmed_at) await db.from("waitlist").update({ confirmed_at: new Date().toISOString(), unsubscribed_at: null }).eq("id", data.id);
        ok = true;
      }
    } catch (e) { console.error("waitlist confirm", e); }
  }
  return (
    <main>
      <Header back="/" line />
      <div className="narrow" style={{ paddingTop: 56, textAlign: "center" }}>
        <h1 style={{ fontSize: 26 }}>{ok ? "You're on the list 🐾" : "That link didn't work"}</h1>
        <p style={{ color: "var(--soft)", lineHeight: 1.5, marginTop: 10 }}>
          {ok ? "We'll email you once a week when new pets are posted. Every email has an unsubscribe link." : "It may be old or cut off. Join again from any listing page and we'll send a fresh one."}
        </p>
        <Link className="btn" href="/" style={{ marginTop: 20 }}>See the pets</Link>
      </div>
    </main>
  );
}
