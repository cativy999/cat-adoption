import { NextResponse } from "next/server";
import { CATEGORIES } from "@/lib/pets";
import { adminDb, button, emailShell, esc, sendMail, SITE_URL, WAITLIST_SLUGS } from "@/lib/server";

const NAMES = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c.name.toLowerCase()]));
const listText = (cats) => cats.map((c) => NAMES[c]).join(" and ");

// Join the weekly waiting list. New or unconfirmed emails get a confirm link;
// confirmed ones just get their lists updated.
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Bad request" }, { status: 400 }); }
  const email = String(body.email || "").trim().toLowerCase();
  const categories = [...new Set((body.categories || []).filter((c) => WAITLIST_SLUGS.includes(c)))];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  if (!categories.length) return NextResponse.json({ error: "Pick at least one list." }, { status: 400 });

  try {
    const db = adminDb();
    const { data: row } = await db.from("waitlist").select("*").eq("email", email).maybeSingle();
    const merged = row && !row.unsubscribed_at ? [...new Set([...row.categories, ...categories])] : categories;
    const { data: saved, error } = row
      ? await db.from("waitlist").update({ categories: merged, unsubscribed_at: null }).eq("id", row.id).select().single()
      : await db.from("waitlist").insert({ email, categories: merged }).select().single();
    if (error) throw error;
    if (saved.confirmed_at) return NextResponse.json({ ok: true, confirmed: true });

    // At most one confirm email per address every 10 minutes.
    if (saved.confirm_sent_at && Date.now() - new Date(saved.confirm_sent_at) < 10 * 60e3) return NextResponse.json({ ok: true });
    const link = `${SITE_URL}/waitlist/confirm?t=${saved.token}`;
    await sendMail({
      to: email,
      subject: "Confirm your Foster to Forever waiting list 🐾",
      text: `Confirm your email to get a weekly email when new ${listText(merged)} are posted:\n${link}\n\nIf you didn't ask for this, ignore this email.`,
      html: emailShell({
        preheader: "One tap to confirm, then we'll email you weekly.",
        body: `<tr><td align="center" style="padding:24px 32px 0;"><h1 style="margin:0;font-size:24px;line-height:1.3;color:#000;">You're almost on the list</h1>
<p style="margin:12px 0 0;font-size:16px;line-height:1.5;color:rgba(0,0,0,0.58);">Confirm your email and we'll send you one email a week when new ${esc(listText(merged))} are posted.</p></td></tr>
<tr><td align="center" style="padding:28px 32px 8px;">${button(link, "Confirm my email")}</td></tr>`,
        footer: "Didn't ask for this? Just ignore this email and you won't hear from us.",
      }),
    });
    await db.from("waitlist").update({ confirm_sent_at: new Date().toISOString() }).eq("id", saved.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("waitlist join", e);
    return NextResponse.json({ error: "Couldn't save that right now. Please try again later." }, { status: 500 });
  }
}
