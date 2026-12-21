import { NextResponse } from "next/server";
import { adminDb } from "@/lib/server";

export const dynamic = "force-dynamic";

// A foster's email and phone for the Message sheet. Anyone can ask, no login,
// but only for people who post pets (fosters and admins), one person at a time.
export async function GET(req) {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  let db;
  try { db = adminDb(); } catch (e) { return NextResponse.json({ error: e.message }, { status: 500 }); }
  const { data: p } = await db.from("profiles").select("is_foster,is_admin").eq("id", id).maybeSingle();
  if (!p?.is_foster && !p?.is_admin) return NextResponse.json({});
  const { data } = await db.from("contacts").select("email,phone,prefers").eq("user_id", id).maybeSingle();
  return NextResponse.json(data || {}, { headers: { "Cache-Control": "no-store" } });
}
