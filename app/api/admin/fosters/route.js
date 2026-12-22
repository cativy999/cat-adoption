import { randomBytes } from "node:crypto";
import { dbFail, reply, whoIs } from "@/lib/fosterServer";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Admins only: everyone who applied to foster, and the links made for the coordinator.
export async function GET(req) {
  const { db, res } = await whoIs(req, { admin: true });
  if (res) return res;
  const [people, shares] = await Promise.all([
    db.from("foster_applications").select("id,name,phone,city,species,capacity,home,created_at").order("created_at", { ascending: false }),
    db.from("foster_shares").select("id,token,created_at,turned_off_at,foster_share_people(application_id)").order("created_at", { ascending: false }),
  ]);
  const error = people.error || shares.error;
  if (error) return dbFail("fosters list", error);
  return reply({
    people: people.data,
    shares: shares.data.map(({ foster_share_people: p, turned_off_at, token, ...s }) => ({ ...s, on: !turned_off_at, token: turned_off_at ? null : token, people: p.map((x) => x.application_id) })),
  });
}

// Make a new link that shows only the picked people.
export async function POST(req) {
  const { db, res } = await whoIs(req, { admin: true });
  if (res) return res;
  const body = await req.json().catch(() => null);
  const ids = [...new Set(Array.isArray(body?.ids) ? body.ids : [])];
  if (!ids.length || ids.length > 200 || !ids.every((id) => typeof id === "string" && UUID.test(id))) return reply({ error: "Pick at least one person." }, 400);
  const token = randomBytes(24).toString("base64url"); // 192 random bits
  const { data: share, error } = await db.from("foster_shares").insert({ token }).select("id").single();
  if (error) return dbFail("share create", error);
  const { error: e2 } = await db.from("foster_share_people").insert(ids.map((application_id) => ({ share_id: share.id, application_id })));
  if (e2) {
    await db.from("foster_shares").delete().eq("id", share.id);
    return e2.code === "23503" ? reply({ error: "Someone you picked just left the list. Reload and try again." }, 409) : dbFail("share people", e2);
  }
  return reply({ id: share.id, token });
}

// Turn a link off for good.
export async function PATCH(req) {
  const { db, res } = await whoIs(req, { admin: true });
  if (res) return res;
  const body = await req.json().catch(() => null);
  if (!UUID.test(String(body?.off))) return reply({ error: "Bad request" }, 400);
  const { data, error } = await db.from("foster_shares").update({ turned_off_at: new Date().toISOString() }).eq("id", body.off).select("id");
  if (error) return dbFail("share off", error);
  return data.length ? reply({ ok: true }) : reply({ error: "That link doesn't exist." }, 404);
}

// Take someone off the list. They disappear from every link too, and can apply again.
export async function DELETE(req) {
  const { db, res } = await whoIs(req, { admin: true });
  if (res) return res;
  const body = await req.json().catch(() => null);
  if (!UUID.test(String(body?.id))) return reply({ error: "Bad request" }, 400);
  const { error } = await db.from("foster_applications").delete().eq("id", body.id);
  return error ? dbFail("application remove", error) : reply({ ok: true });
}
