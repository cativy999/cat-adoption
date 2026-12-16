import { NextResponse } from "next/server";
import { adminDb } from "@/lib/server";

export const dynamic = "force-dynamic";

// Numbers for the admin page. Only someone whose profile has is_admin = true gets an answer.
export async function GET(req) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return NextResponse.json({ error: "Log in first" }, { status: 401 });
  let db;
  try { db = adminDb(); } catch (e) { return NextResponse.json({ error: e.message }, { status: 500 }); }
  const { data: who } = await db.auth.getUser(token);
  if (!who?.user) return NextResponse.json({ error: "Log in first" }, { status: 401 });
  const { data: me } = await db.from("profiles").select("is_admin").eq("id", who.user.id).maybeSingle();
  if (!me?.is_admin) return NextResponse.json({ error: "Admins only" }, { status: 403 });

  const [visits, logins, waitlist] = await Promise.all([visitStats(), loginStats(db), waitlistStats(db)]);
  return NextResponse.json({ visits, logins, waitlist });
}

const DAY = 864e5;
const ago = (d) => new Date(Date.now() - d * DAY);

async function loginStats(db) {
  const users = [];
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return { error: error.message };
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }
  const { data: profiles } = await db.from("profiles").select("id,name,is_foster,is_admin");
  const byId = Object.fromEntries((profiles || []).map((p) => [p.id, p]));
  const recent = users
    .filter((u) => u.last_sign_in_at)
    .sort((a, b) => new Date(b.last_sign_in_at) - new Date(a.last_sign_in_at))
    .slice(0, 25)
    .map((u) => ({ name: byId[u.id]?.name || "", email: u.email, last: u.last_sign_in_at, joined: u.created_at, role: byId[u.id]?.is_admin ? "Admin" : byId[u.id]?.is_foster ? "Foster" : "Member" }));
  return {
    accounts: users.length,
    fosters: (profiles || []).filter((p) => p.is_foster).length,
    signedIn7d: users.filter((u) => u.last_sign_in_at && new Date(u.last_sign_in_at) > ago(7)).length,
    new7d: users.filter((u) => new Date(u.created_at) > ago(7)).length,
    recent,
  };
}

async function waitlistStats(db) {
  const { data, error } = await db.from("waitlist").select("email,categories,confirmed_at,unsubscribed_at,created_at").order("created_at", { ascending: false });
  if (error) return { error: error.message };
  const active = data.filter((r) => r.confirmed_at && !r.unsubscribed_at);
  const per = Object.fromEntries(["kittens", "cats", "puppies", "dogs"].map((c) => [c, active.filter((r) => r.categories.includes(c)).length]));
  return {
    active: active.length,
    pending: data.filter((r) => !r.confirmed_at && !r.unsubscribed_at).length,
    unsubscribed: data.filter((r) => r.unsubscribed_at).length,
    new7d: data.filter((r) => new Date(r.created_at) > ago(7)).length,
    per,
    recent: data.slice(0, 25).map((r) => ({ email: r.email, lists: r.categories, joined: r.created_at, status: r.unsubscribed_at ? "Unsubscribed" : r.confirmed_at ? "Confirmed" : "Not confirmed" })),
  };
}

// Visitors come from PostHog (already on the site). Needs a personal API key with query:read.
async function visitStats() {
  const key = process.env.POSTHOG_PERSONAL_API_KEY, project = process.env.POSTHOG_PROJECT_ID;
  if (!key || !project) return { missing: true };
  const host = process.env.POSTHOG_API_HOST || "https://us.posthog.com";
  const q = async (query) => {
    const r = await fetch(`${host}/api/projects/${project}/query/`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ query: { kind: "HogQLQuery", query } }),
      cache: "no-store",
    });
    if (!r.ok) throw new Error(`PostHog ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return (await r.json()).results;
  };
  try {
    const [[totals], daily, pages, wl] = await Promise.all([
      q(`select uniqIf(distinct_id, timestamp > now() - interval 1 day), uniqIf(distinct_id, timestamp > now() - interval 7 day), uniq(distinct_id), countIf(timestamp > now() - interval 7 day)
         from events where event = '$pageview' and timestamp > now() - interval 30 day`),
      q(`select toDate(timestamp) as d, uniq(distinct_id), count() from events where event = '$pageview' and timestamp > now() - interval 14 day group by d order by d`),
      q(`select properties.$pathname as p, count() as n from events where event = '$pageview' and timestamp > now() - interval 7 day group by p order by n desc limit 10`),
      q(`select event, count() from events where event in ('waitlist_open', 'waitlist_join', 'waitlist_dismiss') and timestamp > now() - interval 30 day group by event`),
    ]);
    return {
      today: totals[0], week: totals[1], month: totals[2], views7d: totals[3],
      daily: daily.map(([d, visitors, views]) => ({ d, visitors, views })),
      pages: pages.map(([p, n]) => ({ p, n })),
      waitlistEvents: Object.fromEntries(wl),
    };
  } catch (e) {
    return { error: e.message };
  }
}
