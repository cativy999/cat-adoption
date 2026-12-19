"use client";
import { useEffect, useState } from "react";
import Header from "@/components/Header";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import "./admin.css";

const when = (d) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });
const LIST = { kittens: "Kittens", cats: "Cats", puppies: "Puppies", dogs: "Dogs" };

export default function Admin() {
  const { profile, loading } = useAuth();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!profile?.is_admin) return;
    (async () => {
      const load = (token) => fetch("/api/admin/stats", { headers: { authorization: `Bearer ${token}` } }).catch(() => null);
      const { data: s } = await supabase.auth.getSession();
      let r = await load(s.session?.access_token);
      // A saved login can go stale while the tab sleeps: get a fresh one and try once more.
      if (r?.status === 401) {
        const { data: f } = await supabase.auth.refreshSession();
        if (f.session) r = await load(f.session.access_token);
      }
      const j = await r?.json().catch(() => null);
      if (!r?.ok) return setErr(j?.error || "Couldn't load the numbers.");
      setData(j);
    })();
  }, [profile]);

  if (loading) return <main><Header back="/" line title="Admin" /><div className="empty">Loading…</div></main>;
  if (!profile?.is_admin) return <main><Header back="/" line title="Admin" /><div className="empty">This page is for admins only.</div></main>;

  const v = data?.visits || {}, l = data?.logins, w = data?.waitlist;
  const maxDay = Math.max(1, ...(v?.daily || []).map((d) => d.visitors));
  return (
    <main className="admin">
      <Header back="/" line title="Admin" />
      <div className="wrap">
        {err && <div className="err" role="alert" style={{ marginTop: 16 }}>{err}</div>}
        {!data && !err && <div className="empty">Loading…</div>}
        {data && (
          <>
            <section>
              <h2>Visitors</h2>
              {v.missing ? (
                <p className="note">Connect PostHog to see visitors: add <code>POSTHOG_PERSONAL_API_KEY</code> and <code>POSTHOG_PROJECT_ID</code> in Vercel.</p>
              ) : v.error ? (
                <p className="note">PostHog didn&apos;t answer: {v.error}</p>
              ) : (
                <>
                  <div className="tiles">
                    <Tile n={v.today} l="Today" />
                    <Tile n={v.week} l="Last 7 days" />
                    <Tile n={v.month} l="Last 30 days" />
                    <Tile n={v.views7d} l="Page views, 7 days" />
                  </div>
                  <div className="adm-bars" aria-label="Visitors per day, last 14 days">
                    {v.daily.map((d) => (
                      <div key={d.d} className="adm-col" title={`${d.d}: ${d.visitors} visitors, ${d.views} views`}>
                        <span className="adm-n">{d.visitors}</span>
                        <span className="adm-bar" style={{ height: `${(d.visitors / maxDay) * 100}%` }} />
                        <span className="adm-d">{new Date(d.d + "T00:00:00").toLocaleDateString("en-US", { month: "numeric", day: "numeric" })}</span>
                      </div>
                    ))}
                  </div>
                  {v.pages.length > 0 && (
                    <>
                      <h3>Top pages, last 7 days</h3>
                      <table><tbody>{v.pages.map((p) => <tr key={p.p}><td>{p.p}</td><td className="num">{p.n}</td></tr>)}</tbody></table>
                    </>
                  )}
                </>
              )}
            </section>

            {v.funnel && (
              <section>
                <h2>Conversion, last 30 days</h2>
                <p className="note">How many visitors got all the way to contacting a foster. Each number is people, not clicks.</p>
                <div className="funnel">
                  {[
                    ["Visited the site", v.funnel.visitors],
                    ["Opened a pet's page", v.funnel.petViewers],
                    ["Tapped Message", v.funnel.messagePeople],
                    ["Tapped Text or Email", v.funnel.contactPeople],
                  ].map(([label, n], i, all) => (
                    <div key={label} className="step">
                      <div className="step-top"><span>{label}</span><b>{n}</b></div>
                      <div className="step-bar"><span style={{ width: `${all[0][1] ? Math.max(2, (n / all[0][1]) * 100) : 0}%` }} /></div>
                      {i > 0 && <span className="step-pct">{all[i - 1][1] ? Math.round((n / all[i - 1][1]) * 100) : 0}% of the step before</span>}
                    </div>
                  ))}
                </div>
                <p className="note">
                  Overall conversion: <b>{v.funnel.visitors ? ((v.funnel.contactPeople / v.funnel.visitors) * 100).toFixed(1) : 0}%</b> of visitors contacted a foster
                  {" "}({v.byMethod?.text || 0} texts, {v.byMethod?.email || 0} emails).
                </p>
                {v.topPets?.length > 0 && (
                  <>
                    <h3>Pets people asked about</h3>
                    <table>
                      <thead><tr><th>Pet</th><th className="num">Message taps</th><th className="num">Text / Email</th></tr></thead>
                      <tbody>{v.topPets.map((p) => <tr key={p.pet}><td><a href={`/animal/${p.pet}`}>{p.pet}</a></td><td className="num">{p.msg}</td><td className="num">{p.contact}</td></tr>)}</tbody>
                    </table>
                  </>
                )}
              </section>
            )}

            <section>
              <h2>Logins</h2>
              {l.error ? <p className="note">{l.error}</p> : (
                <>
                  <div className="tiles">
                    <Tile n={l.accounts} l="Accounts" />
                    <Tile n={l.fosters} l="Fosters" />
                    <Tile n={l.signedIn7d} l="Logged in, 7 days" />
                    <Tile n={l.new7d} l="New, 7 days" />
                  </div>
                  <h3>Latest logins</h3>
                  <table>
                    <thead><tr><th>Who</th><th>Last login</th><th>Joined</th></tr></thead>
                    <tbody>{l.recent.map((u) => <tr key={u.email}><td><b>{u.name || u.email}</b><span className="sub">{u.email} · {u.role}</span></td><td>{when(u.last)}</td><td>{when(u.joined)}</td></tr>)}</tbody>
                  </table>
                </>
              )}
            </section>

            <section>
              <h2>Waiting list</h2>
              {w.error ? <p className="note">{w.error}</p> : (
                <>
                  <div className="tiles">
                    <Tile n={w.active} l="On the list" />
                    <Tile n={w.pending} l="Not confirmed yet" />
                    <Tile n={w.new7d} l="Joined, 7 days" />
                    <Tile n={w.unsubscribed} l="Unsubscribed" />
                  </div>
                  <div className="tiles small">
                    {Object.entries(LIST).map(([k, name]) => <Tile key={k} n={w.per[k]} l={name} />)}
                  </div>
                  {v && !v.missing && !v.error && (
                    <p className="note">Pop-up bar, last 30 days: opened {v.waitlistEvents.waitlist_open || 0} times · closed {v.waitlistEvents.waitlist_dismiss || 0} · joined {v.waitlistEvents.waitlist_join || 0}</p>
                  )}
                  {w.recent.length > 0 && (
                    <>
                      <h3>Latest sign-ups</h3>
                      <table>
                        <thead><tr><th>Email</th><th>Lists</th><th>Joined</th></tr></thead>
                        <tbody>{w.recent.map((r) => <tr key={r.email}><td><b>{r.email}</b><span className="sub">{r.status}</span></td><td>{r.lists.map((c) => LIST[c]).join(", ")}</td><td>{when(r.joined)}</td></tr>)}</tbody>
                      </table>
                    </>
                  )}
                </>
              )}
            </section>
          </>
        )}
        <div style={{ height: 48 }} />
      </div>
    </main>
  );
}

function Tile({ n, l }) {
  return <div className="tile"><b>{(n ?? 0).toLocaleString()}</b><span>{l}</span></div>;
}
