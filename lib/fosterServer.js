// Server-only helpers for "Apply to foster": never import from a "use client" file.
import { NextResponse } from "next/server";
import { adminDb } from "./server";

export const reply = (body, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Who is asking? Gives { db, user } or { res } with the refusal to send back.
export async function whoIs(req, { admin = false } = {}) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return { res: reply({ error: "Log in first" }, 401) };
  let db;
  try { db = adminDb(); } catch (e) { return { res: reply({ error: e.message }, 500) }; }
  const { data } = await db.auth.getUser(token);
  if (!data?.user) return { res: reply({ error: "Log in first" }, 401) };
  if (admin) {
    const { data: me } = await db.from("profiles").select("is_admin").eq("id", data.user.id).maybeSingle();
    if (!me?.is_admin) return { res: reply({ error: "Admins only" }, 403) };
  }
  return { db, user: data.user };
}

// Database trouble: say so plainly when the tables haven't been created yet.
export function dbFail(where, error) {
  console.error(where, error.code, error.message);
  if (["PGRST205", "42P01"].includes(error.code)) return reply({ error: "Foster applications aren't open yet. Please check back soon.", setup: true }, 503);
  return reply({ error: "Something went wrong. Please try again." }, 500);
}
