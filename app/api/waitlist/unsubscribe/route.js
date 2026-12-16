import { NextResponse } from "next/server";
import { adminDb } from "@/lib/server";

// Used by the Unsubscribe button and by email apps' one-click unsubscribe (List-Unsubscribe-Post).
export async function POST(req) {
  const t = new URL(req.url).searchParams.get("t");
  if (!/^[0-9a-f-]{36}$/i.test(t || "")) return NextResponse.json({ error: "Bad link" }, { status: 400 });
  const { error } = await adminDb().from("waitlist").update({ unsubscribed_at: new Date().toISOString() }).eq("token", t);
  if (error) return NextResponse.json({ error: "Try again later" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
