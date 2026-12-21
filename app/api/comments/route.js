import { createClient } from "@supabase/supabase-js";
import { after, NextResponse } from "next/server";
import { commentEmail, whoToEmail } from "@/lib/commentEmails";
import { adminDb, sendMail } from "@/lib/server";
import { key, url } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Post a comment or reply, then email the people it's for. Saving it here, rather than
// in the browser, means each comment sends its emails exactly once.
export async function POST(req) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return NextResponse.json({ error: "Log in to comment." }, { status: 401 });
  let input;
  try { input = await req.json(); } catch { return NextResponse.json({ error: "Bad request" }, { status: 400 }); }
  const body = String(input?.body ?? "").trim();
  if (!body || body.length > 2000) return NextResponse.json({ error: "Comments can be up to 2,000 characters." }, { status: 400 });

  try {
    // Acts as the person commenting, so the database's own rules decide what they can post.
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data: who } = await db.auth.getUser(token);
    if (!who?.user) return NextResponse.json({ error: "Please log in again to comment." }, { status: 401 });
    const authorId = who.user.id;

    const { data: pet } = await db.from("animals").select("id,code,name,foster_id").eq("id", input.animal_id).maybeSingle();
    if (!pet) return NextResponse.json({ error: "This pet is no longer listed." }, { status: 404 });

    const parentId = input.parent_id || null;
    let thread = [];
    if (parentId) {
      const { data: parent } = await db.from("comments").select("id,user_id").eq("id", parentId).eq("animal_id", pet.id).is("parent_id", null).maybeSingle();
      if (!parent) return NextResponse.json({ error: "That comment was deleted." }, { status: 404 });
      const { data: replies } = await db.from("comments").select("user_id").eq("parent_id", parentId);
      thread = [parent, ...(replies || [])];
    }

    const { error } = await db.from("comments").insert({ animal_id: pet.id, user_id: authorId, parent_id: parentId, body });
    if (error) throw error;

    // The comment is saved, so an email problem is logged and never shown as a failed post.
    after(() => notify({ pet, authorId, thread, body, isReply: Boolean(parentId) }).catch((e) => console.error("comment email", e)));
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("comment", e);
    return NextResponse.json({ error: "Couldn't post that right now. Please try again." }, { status: 500 });
  }
}

async function notify({ pet, authorId, thread, body, isReply }) {
  const ids = whoToEmail({ authorId, fosterId: pet.foster_id, thread });
  if (!ids.length) return;
  const db = adminDb();
  const { data: author } = await db.from("profiles").select("name").eq("id", authorId).maybeSingle();
  await Promise.all(ids.map(async (id) => {
    try {
      // The address they log in with, which we know is really theirs.
      const { data, error } = await db.auth.admin.getUserById(id);
      if (error) throw error;
      if (!data.user?.email) return;
      await sendMail({ to: data.user.email, ...commentEmail({ pet, author: author?.name, body, isReply, toFoster: id === pet.foster_id }) });
    } catch (e) {
      console.error("comment email", id, e);
    }
  }));
}
