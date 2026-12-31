import { NextResponse } from "next/server";
import { EMAIL_LISTS, emailListsOf } from "@/lib/pets";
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

  const since = await lastLook(db, who.user);
  const [visits, logins, waitlist] = await Promise.all([visitStats(since), loginStats(db, since), waitlistStats(db, since)]);
  if (visits.topPets) visits.topPets = await adoptedLast(db, visits.topPets);
  return NextResponse.json({ since, visits, logins, waitlist });
}

const DAY = 864e5;
const SAME_LOOK = 10 * 60e3; // reloading within 10 minutes is still the same look, so the red numbers stay

// When this admin last looked at the page: anything after it is "new". Kept on their login, so phone and computer agree.
async function lastLook(db, user) {
  const now = Date.now();
  const saved = user.app_metadata?.admin_look || {};
  const seen = Date.parse(saved.seen) || now - DAY; // first time ever: the last 24 hours
  const since = new Date(now - seen < SAME_LOOK && Date.parse(saved.since) ? saved.since : seen).toISOString();
  const { error } = await db.auth.admin.updateUserById(user.id, { app_metadata: { admin_look: { since, seen: new Date(now).toISOString() } } });
  if (error) console.error("admin last look", error.message);
  return since;
}

// Adopted pets go under the ones still looking for a home. Both groups keep their most-asked-first order.
async function adoptedLast(db, pets) {
  const { data, error } = await db.from("animals").select("code").eq("status", "adopted");
  if (error) console.error("admin adopted pets", error.message);
  const adopted = new Set((data || []).map((a) => a.code));
  return pets.map((p) => ({ ...p, adopted: adopted.has(p.pet.toUpperCase()) })).sort((a, b) => a.adopted - b.adopted);
}

const ago = (d) => new Date(Date.now() - d * DAY);

async function loginStats(db, since) {
  const users = [];
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return { error: error.message };
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }
  const isNew = (d) => Boolean(d) && new Date(d) > new Date(since);
  const { data: profiles } = await db.from("profiles").select("id,name,is_foster,is_admin");
  const byId = Object.fromEntries((profiles || []).map((p) => [p.id, p]));
  const recent = users
    .filter((u) => u.last_sign_in_at)
    .sort((a, b) => new Date(b.last_sign_in_at) - new Date(a.last_sign_in_at))
    .map((u) => ({ name: byId[u.id]?.name || "", email: u.email, last: u.last_sign_in_at, joined: u.created_at, isNew: isNew(u.created_at), role: byId[u.id]?.is_admin ? "Admin" : byId[u.id]?.is_foster ? "Foster" : "Member" }));
  return {
    accounts: users.length,
    fosters: (profiles || []).filter((p) => p.is_foster).length,
    signedIn7d: users.filter((u) => u.last_sign_in_at && new Date(u.last_sign_in_at) > ago(7)).length,
    new7d: users.filter((u) => new Date(u.created_at) > ago(7)).length,
    fresh: { accounts: users.filter((u) => isNew(u.created_at)).length, signedIn: users.filter((u) => isNew(u.last_sign_in_at)).length },
    recent,
  };
}

async function waitlistStats(db, since) {
  const { data, error } = await db.from("waitlist").select("email,categories,confirmed_at,unsubscribed_at,created_at").order("created_at", { ascending: false });
  if (error) return { error: error.message };
  const active = data.filter((r) => r.confirmed_at && !r.unsubscribed_at);
  const perList = (rows) => Object.fromEntries(EMAIL_LISTS.map((l) => [l.species, rows.filter((r) => emailListsOf(r.categories).includes(l)).length]));
  const isNew = (d) => Boolean(d) && new Date(d) > new Date(since);
  const newActive = active.filter((r) => isNew(r.confirmed_at));
  return {
    active: active.length,
    pending: data.filter((r) => !r.confirmed_at && !r.unsubscribed_at).length,
    unsubscribed: data.filter((r) => r.unsubscribed_at).length,
    new7d: data.filter((r) => new Date(r.created_at) > ago(7)).length,
    per: perList(active),
    fresh: {
      active: newActive.length,
      pending: data.filter((r) => !r.confirmed_at && !r.unsubscribed_at && isNew(r.created_at)).length,
      unsubscribed: data.filter((r) => isNew(r.unsubscribed_at)).length,
      joined: data.filter((r) => isNew(r.created_at)).length,
      per: perList(newActive),
    },
    recent: data.map((r) => ({ email: r.email, lists: emailListsOf(r.categories).map((l) => l.name), joined: r.created_at, isNew: isNew(r.created_at), status: r.unsubscribed_at ? "Unsubscribed" : r.confirmed_at ? "Confirmed" : "Not confirmed" })),
  };
}

// Visitors come from PostHog (already on the site). Needs a personal API key with query:read.
async function visitStats(since) {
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
    // "New" counts are today's number minus what it would be without anything since the last look.
    const NEW = `timestamp > now() - interval ${Math.max(1, Math.round((Date.now() - new Date(since)) / 1000))} second`;
    const newPeople = (cond) => `uniqIf(distinct_id, ${cond}) - uniqIf(distinct_id, ${cond} and not (${NEW}))`;
    const TODAY = `timestamp >= toStartOfDay(toTimeZone(now(), ${TZ}))`;
    const WEEK = `timestamp > now() - interval 7 day`;
    const [[totals], daily, pages, wl, [funnel], byMethod, topPets] = await Promise.all([
      q(`select uniqIf(distinct_id, timestamp >= toStartOfDay(toTimeZone(now(), ${TZ}))), uniqIf(distinct_id, timestamp > now() - interval 7 day), uniq(distinct_id), countIf(timestamp > now() - interval 7 day),
                ${newPeople(TODAY)}, ${newPeople(WEEK)}, ${newPeople("1 = 1")}, countIf(${WEEK} and ${NEW})
         from events where event = '$pageview' and timestamp > now() - interval 30 day`),
      q(`select toDate(toTimeZone(timestamp, ${TZ})) as d, uniq(distinct_id), count() from events where event = '$pageview' and timestamp >= toStartOfDay(toTimeZone(now(), ${TZ})) - interval 13 day group by d order by d`),
      q(`select properties.$pathname as p, count() as n, countIf(${NEW}) as fresh from events where event = '$pageview' and timestamp > now() - interval 7 day group by p order by n desc limit 10`),
      q(`select event, count() from events where event in ('waitlist_open', 'waitlist_join', 'waitlist_dismiss') and timestamp > now() - interval 30 day group by event`),
      q(`select uniqIf(distinct_id, event = '$pageview'),
                uniqIf(distinct_id, event = '$pageview' and properties.$pathname like '/animal/%'),
                uniqIf(distinct_id, ${MSG}), countIf(${MSG}),
                uniqIf(distinct_id, ${CONTACT}), countIf(${CONTACT}),
                ${newPeople("event = '$pageview'")}, ${newPeople("event = '$pageview' and properties.$pathname like '/animal/%'")}, ${newPeople(MSG)}, ${newPeople(CONTACT)}
         from events where timestamp > now() - interval 30 day`),
      q(`select if(event = 'contact_click', properties.method, if(properties.$el_text like 'Text %', 'text', 'email')) as m, count()
         from events where timestamp > now() - interval 30 day and ${CONTACT} group by m`),
      q(`select replaceOne(properties.$pathname, '/animal/', '') as pet, countIf(${MSG}) as msg, countIf(${CONTACT}) as contact,
                countIf(${MSG} and ${NEW}) as newMsg, countIf(${CONTACT} and ${NEW}) as newContact
         from events where timestamp > now() - interval 30 day and properties.$pathname like '/animal/%' and (${MSG} or ${CONTACT})
         group by pet order by contact desc, msg desc limit 500`),
    ]);
    return {
      today: totals[0], week: totals[1], month: totals[2], views7d: totals[3],
      fresh: { today: totals[4], week: totals[5], month: totals[6], views7d: totals[7] },
      daily: daily.map(([d, visitors, views]) => ({ d, visitors, views })),
      pages: pages.map(([p, n, fresh]) => ({ p, n, fresh })),
      waitlistEvents: Object.fromEntries(wl),
      funnel: { visitors: funnel[0], petViewers: funnel[1], messagePeople: funnel[2], messageTaps: funnel[3], contactPeople: funnel[4], contactTaps: funnel[5], fresh: funnel.slice(6, 10) },
      byMethod: Object.fromEntries(byMethod),
      topPets: topPets.map(([pet, msg, contact, newMsg, newContact]) => ({ pet, msg, contact, newMsg, newContact })),
      // Asked for on its own: if it fails, the rest of the numbers still show.
      shares: await q(`select replaceOne(properties.$pathname, '/animal/', '') as pet, event, properties.$geoip_city_name as city,
                uniq(distinct_id), uniqIf(distinct_id, ${TODAY}), uniqIf(distinct_id, ${WEEK}), ${newPeople("1 = 1")}
         from events where timestamp > now() - interval 30 day and properties.$pathname like '/animal/%'
           and (event = 'pet_share' or (event = '$pageview' and properties.$current_url like '%via=share%'))
         group by pet, event, city limit 2000`).then(shareStats).catch((e) => ({ error: e.message })),
    };
  } catch (e) {
    return { error: e.message };
  }
}

// One row per pet: who shared it and who opened a shared link, with the cities PostHog guessed for each.
function shareStats(rows) {
  const pets = {};
  const total = { today: 0, week: 0, openedWeek: 0, freshToday: 0, freshWeek: 0, freshOpened: 0 };
  for (const [pet, event, city, month, today, week, fresh] of rows) {
    const p = (pets[pet] ||= { pet, shared: 0, opened: 0, newShared: 0, newOpened: 0, from: [], openedIn: [] });
    const shared = event === "pet_share";
    p[shared ? "shared" : "opened"] += month;
    p[shared ? "newShared" : "newOpened"] += fresh;
    if (city) p[shared ? "from" : "openedIn"].push(city);
    if (shared) { total.today += today; total.week += week; total.freshToday += Math.min(today, fresh); total.freshWeek += Math.min(week, fresh); }
    else { total.openedWeek += week; total.freshOpened += Math.min(week, fresh); }
  }
  return { ...total, pets: Object.values(pets).sort((a, b) => b.shared - a.shared || b.opened - a.opened) };
}
