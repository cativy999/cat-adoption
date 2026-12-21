// Server-only: who hears about a new comment, and what the email says.
import { button, emailShell, esc, SITE_URL } from "@/lib/server";

// The pet's foster hears about every comment. On a reply, so does everyone already
// in that conversation. Nobody is emailed about their own comment.
export function whoToEmail({ authorId, fosterId, thread }) {
  const ids = new Set([fosterId, ...thread.map((c) => c.user_id)]);
  ids.delete(authorId);
  ids.delete(null);
  ids.delete(undefined);
  return [...ids];
}

const oneLine = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

export function commentEmail({ pet, author, body, isReply, toFoster }) {
  const who = oneLine(author) || "Someone";
  const link = `${SITE_URL}/animal/${pet.code}#comments`;
  const title = isReply ? `${who} replied about ${pet.name}` : `${who} commented on ${pet.name}`;
  return {
    subject: oneLine(title),
    text: `${title} (${pet.code}):\n\n${body}\n\nSee it and reply: ${link}\n\nPlease reply on the page. Answers to this email don't reach them.`,
    html: emailShell({
      preheader: oneLine(body).slice(0, 120),
      body: `<tr><td align="center" style="padding:24px 32px 0;"><h1 style="margin:0;font-size:24px;line-height:1.3;color:#000;">${esc(title)}</h1></td></tr>
<tr><td style="padding:20px 32px 0;"><div style="padding:16px 20px;border-radius:10px;background:#f5f5f5;font-size:16px;line-height:1.5;color:rgba(0,0,0,0.87);word-break:break-word;">${esc(body).replace(/\r?\n/g, "<br>")}</div></td></tr>
<tr><td align="center" style="padding:28px 32px 8px;">${button(link, "See it and reply")}</td></tr>`,
      footer: `Please reply on the page. Answers to this email don't reach them.<br>${toFoster ? `You're getting this because you foster ${esc(pet.name)}.` : `You're getting this because you commented on ${esc(pet.name)}'s page.`}`,
    }),
  };
}
