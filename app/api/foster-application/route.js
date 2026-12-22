import { checkApplication } from "@/lib/fosterApply";
import { dbFail, reply, whoIs } from "@/lib/fosterServer";

export const dynamic = "force-dynamic";

const COLS = "name,phone,city,species,capacity,home,created_at";

// Your own application to foster: read it, send or change it, take it back.
// Always tied to the login that's asking, so nobody can reach someone else's.
export async function GET(req) {
  const { db, user, res } = await whoIs(req);
  if (res) return res;
  const { data, error } = await db.from("foster_applications").select(COLS).eq("user_id", user.id).maybeSingle();
  return error ? dbFail("application read", error) : reply({ application: data });
}

export async function POST(req) {
  const { db, user, res } = await whoIs(req);
  if (res) return res;
  const { value, error: bad } = checkApplication(await req.json().catch(() => null));
  if (bad) return reply({ error: bad }, 400);
  const { data, error } = await db
    .from("foster_applications")
    .upsert({ ...value, user_id: user.id, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
    .select(COLS)
    .single();
  return error ? dbFail("application save", error) : reply({ application: data });
}

export async function DELETE(req) {
  const { db, user, res } = await whoIs(req);
  if (res) return res;
  const { error } = await db.from("foster_applications").delete().eq("user_id", user.id);
  return error ? dbFail("application delete", error) : reply({ application: null });
}
