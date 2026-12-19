import { NextResponse } from "next/server";
import { adminDb } from "@/lib/server";

export const dynamic = "force-dynamic";

// Numbers for the admin page. Only someone whose profile has is_admin = true gets an answer.
export async function GET(req) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return NextResponse.json({ error: "Log in first" }, { status: 401 });
  let db;
  try { db = adminDb(); } catch (e) { return NextResponse.json({ error: e.message }, { status: 500 }); }
  const { data: who, error: authErr } = await db.auth.getUser(token);
  // Show why, so a real problem (like a wrong server key) doesn't look like being logged out.
  if (!who?.user) return NextResponse.json({ error: `Log in first${authErr?.message ? ` (${authErr.message})` : ""}` }, { status: 401 });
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
    // Older clicks were only autocaptured, so match the button text too.
    const MSG = `(event = 'message_click' or (event = '$autocapture' and properties.$el_text like 'Message %'))`;
    const CONTACT = `(event = 'contact_click' or (event = '$autocapture' and (properties.$el_text like 'Text %' or properties.$el_text like 'Email %')))`;
    // Days follow Pacific time, so "Today" and the daily bars match the calendar in California.
    const TZ = "'America/Los_Angeles'";
    const [[totals], daily, pages, wl, [funnel], byMethod, topPets] = await Promise.all([
      q(`select uniqIf(distinct_id, timestamp >= toStartOfDay(toTimeZone(now(), ${TZ}))), uniqIf(distinct_id, timestamp > now() - interval 7 day), uniq(distinct_id), countIf(timestamp > now() - interval 7 day)
         from events where event = '$pageview' and timestamp > now() - interval 30 day`),
      q(`select toDate(toTimeZone(timestamp, ${TZ})) as d, uniq(distinct_id), count() from events where event = '$pageview' and timestamp >= toStartOfDay(toTimeZone(now(), ${TZ})) - interval 13 day group by d order by d`),
      q(`select properties.$pathname as p, count() as n from events where event = '$pageview' and timestamp > now() - interval 7 day group by p order by n desc limit 10`),
      q(`select event, count() from events where event in ('waitlist_open', 'waitlist_join', 'waitlist_dismiss') and timestamp > now() - interval 30 day group by event`),
      q(`select uniqIf(distinct_id, event = '$pageview'),
                uniqIf(distinct_id, event = '$pageview' and properties.$pathname like '/animal/%'),
                uniqIf(distinct_id, ${MSG}), countIf(${MSG}),
                uniqIf(distinct_id, ${CONTACT}), countIf(${CONTACT})
         from events where timestamp > now() - interval 30 day`),
      q(`select if(event = 'contact_click', properties.method, if(properties.$el_text like 'Text %', 'text', 'email')) as m, count()
         from events where timestamp > now() - interval 30 day and ${CONTACT} group by m`),
      q(`select replaceOne(properties.$pathname, '/animal/', '') as pet, countIf(${MSG}) as msg, countIf(${CONTACT}) as contact
         from events where timestamp > now() - interval 30 day and properties.$pathname like '/animal/%' and (${MSG} or ${CONTACT})
         group by pet order by contact desc, msg desc limit 10`),
    ]);
    return {
      today: totals[0], week: totals[1], month: totals[2], views7d: totals[3],
      daily: daily.map(([d, visitors, views]) => ({ d, visitors, views })),
      pages: pages.map(([p, n]) => ({ p, n })),
      waitlistEvents: Object.fromEntries(wl),
      funnel: { visitors: funnel[0], petViewers: funnel[1], messagePeople: funnel[2], messageTaps: funnel[3], contactPeople: funnel[4], contactTaps: funnel[5] },
      byMethod: Object.fromEntries(byMethod),
      topPets: topPets.map(([pet, msg, contact]) => ({ pet, msg, contact })),
    };
  } catch (e) {
    return { error: e.message };
  }
}
