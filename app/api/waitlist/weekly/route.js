import { NextResponse } from "next/server";
import { CATEGORIES, EMAIL_LISTS, ageText, emailListsOf, isYoung } from "@/lib/pets";
import { adminDb, emailShell, esc, sendMail, SITE_URL } from "@/lib/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Vercel Cron calls this once a week (vercel.json). It emails each confirmed
// subscriber the pets posted in the last 7 days on their lists, and skips anyone
// whose lists got nothing new. Add ?dry=1 to see who would get what without sending,
// or ?to=you@example.com to send only to that subscriber (for testing).
export async function GET(req) {
  if (process.env.CRON_SECRET && req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const dry = url.searchParams.has("dry");
  const only = url.searchParams.get("to")?.toLowerCase();

  const db = adminDb();
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const { data: pets, error: pe } = await db.from("animals").select("code,name,species,birthday,birthday_approx,photos,status,created_at").gte("created_at", since).neq("status", "adopted").order("created_at");
  if (pe) return NextResponse.json({ error: pe.message }, { status: 500 });
  const bySpecies = Object.fromEntries(EMAIL_LISTS.map((l) => [l.species, pets.filter((a) => a.species === l.species)]));
  const oldList = (a) => EMAIL_LISTS.find((l) => l.species === a.species).slugs[isYoung(a) ? 0 : 1];

  let q = db.from("waitlist").select("id,email,categories,token").not("confirmed_at", "is", null).is("unsubscribed_at", null);
  if (only) q = q.eq("email", only);
  const { data: subs, error: se } = await q;
  if (se) return NextResponse.json({ error: se.message }, { status: 500 });

  const report = [];
  for (const s of subs) {
    const sections = emailListsOf(s.categories).filter((l) => bySpecies[l.species].length);
    if (!sections.length) { report.push({ email: s.email, sent: false, reason: "nothing new" }); continue; }
    const count = sections.reduce((n, c) => n + bySpecies[c.species].length, 0);
    // Signed up back when kittens and adult cats were separate, and this email goes beyond that pick: say why.
    const wider = sections.filter((l) => bySpecies[l.species].some((a) => !s.categories.includes(oldList(a))));
    const note = wider.length ? `Your list now covers ${wider.map((l) => l.name.toLowerCase()).join(" and ")} of every age, so you may see some you didn't pick before.` : "";
    if (dry) { report.push({ email: s.email, would_send: count }); continue; }
    const unsub = `${SITE_URL}/waitlist/unsubscribe?t=${s.token}`;
    try {
      await sendMail({
        to: s.email,
        subject: `${count} new ${count === 1 ? "pet" : "pets"} looking for a home this week 🐾`,
        text: (note ? note + "\n\n" : "") + sections.map((c) => `${c.name}:\n` + bySpecies[c.species].map((a) => `- ${a.name} (${ageText(a)}): ${SITE_URL}/animal/${a.code}`).join("\n")).join("\n\n") + `\n\nUnsubscribe: ${unsub}`,
        html: weeklyHtml(sections, bySpecies, unsub, note),
        headers: { "List-Unsubscribe": `<${SITE_URL}/api/waitlist/unsubscribe?t=${s.token}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      });
      await db.from("waitlist").update({ last_sent_at: new Date().toISOString() }).eq("id", s.id);
      report.push({ email: s.email, sent: count });
    } catch (e) {
      report.push({ email: s.email, sent: false, reason: e.message });
    }
  }
  return NextResponse.json({ pets: pets.length, subscribers: subs.length, report });
}

function weeklyHtml(sections, bySpecies, unsub, note) {
  const card = (a) => `<td width="33%" valign="top" style="padding:6px;">
<a href="${SITE_URL}/animal/${a.code}" style="text-decoration:none;color:#000;">
${a.photos?.[0] ? `<img src="${esc(a.photos[0])}" width="140" alt="${esc(a.name)}" style="display:block;width:100%;max-width:140px;height:auto;aspect-ratio:4/5;object-fit:cover;border-radius:10px;border:0;">` : `<div style="height:100px;border-radius:10px;background:#f5f5f5;"></div>`}
<div style="margin-top:8px;font-size:15px;font-weight:700;">${esc(a.name)}</div>
<div style="font-size:13px;color:rgba(0,0,0,0.58);">${esc(ageText(a))}</div></a></td>`;
  const rows = (list) => {
    let out = "";
    for (let i = 0; i < list.length; i += 3) out += `<tr>${[0, 1, 2].map((k) => (list[i + k] ? card(list[i + k]) : '<td width="33%"></td>')).join("")}</tr>`;
    return out;
  };
  const body = sections.map((c) => `<tr><td style="padding:24px 24px 0;"><h2 style="margin:0 8px 4px;font-size:20px;color:#000;">New ${esc(c.name.toLowerCase())}</h2>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows(bySpecies[c.species])}</table>
<div style="padding:4px 8px 0;"><a href="${SITE_URL}/list/${CATEGORIES.find((k) => k.species === c.species).slug}" style="font-size:14px;font-weight:600;color:#000;">See all ${esc(c.name.toLowerCase())} →</a></div></td></tr>`).join("");
  return emailShell({
    preheader: "New pets posted this week, picked for your waiting list.",
    body: `<tr><td align="center" style="padding:20px 32px 0;"><h1 style="margin:0;font-size:24px;line-height:1.3;color:#000;">New this week</h1>${note ? `<p style="margin:12px 0 0;font-size:14px;line-height:1.5;color:rgba(0,0,0,0.58);">${esc(note)}</p>` : ""}</td></tr>${body}`,
    footer: `You're getting this because you joined the Foster to Forever waiting list.<br><a href="${unsub}" style="color:rgba(0,0,0,0.58);">Unsubscribe</a>`,
  });
}
