"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Header from "@/components/Header";
import FosterApplicants from "@/components/FosterApplicants";
import { useAuth } from "@/lib/auth";
import { authFetch } from "@/lib/authFetch";
import "./admin.css";

const when = (d) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });
const LIST = { cat: "Cats", dog: "Dogs" };

export default function Admin() {
  const { user, profile, loading } = useAuth();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [who, setWho] = useState("team"); // which logins to show: "team" (admin and fosters) or "members"

  useEffect(() => {
    if (!profile?.is_admin) return;
    authFetch("/api/admin/stats").then((r) => (r.ok ? setData(r.data) : setErr(r.data?.error || "Couldn't load the numbers.")));
  }, [profile]);

  if (loading) return <main><Header back="/" line title="Admin" /><div className="empty">Loading…</div></main>;
  if (!user) return (
    <main>
      <Header back="/" line title="Admin" />
      <div className="empty">You&apos;re logged out. Log in to see the numbers.<br /><Link className="btn" style={{ marginTop: 20 }} href="/login?next=/admin">Log in</Link></div>
    </main>
  );
  if (!profile) return <main><Header back="/" line title="Admin" /><div className="empty">Loading…</div></main>;
  if (!profile.is_admin) return <main><Header back="/" line title="Admin" /><div className="empty">This page is for admins only.</div></main>;

  const v = data?.visits || {}, l = data?.logins, w = data?.waitlist;
  const team = (l?.recent || []).filter((u) => u.role !== "Member");
  const members = (l?.recent || []).filter((u) => u.role === "Member");
  const maxDay = Math.max(1, ...(v?.daily || []).map((d) => d.visitors));
  return (
    <main className="admin">
      <Header back="/" line title="Admin" />
      <div className="wrap">
        {data?.since && <p className="adm-since"><span className="adm-new">+1</span> Red means new since you last looked, {when(data.since)}.</p>}
        <FosterApplicants since={data?.since} />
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
                    <Tile n={v.today} fresh={v.fresh.today} l="Today" />
                    <Tile n={v.week} fresh={v.fresh.week} l="Last 7 days" />
                    <Tile n={v.month} fresh={v.fresh.month} l="Last 30 days" />
                    <Tile n={v.views7d} fresh={v.fresh.views7d} l="Page views, 7 days" />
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
                      <ShortTable rows={v.pages} isNew={(p) => p.fresh > 0} row={(p) => <tr key={p.p}><td><PageLink path={p.p} /></td><td className="num"><Num n={p.n} fresh={p.fresh} /></td></tr>} />
                    </>
                  )}
                </>
              )}
            </section>

            {v.shares && (
              <section>
                <h2>Shares</h2>
                {v.shares.error ? <p className="note">PostHog didn&apos;t answer: {v.shares.error}</p> : (
                  <>
                    <div className="tiles">
                      <Tile n={v.shares.today} fresh={v.shares.freshToday} l="Shared today" />
                      <Tile n={v.shares.week} fresh={v.shares.freshWeek} l="Shared, 7 days" />
                      <Tile n={v.shares.openedWeek} fresh={v.shares.freshOpened} l="Opened a shared link, 7 days" />
                    </div>
                    {v.shares.pets.length === 0 ? <p className="note">No shares yet.</p> : (
                      <>
                        <h3>Shared pets, last 30 days ({v.shares.pets.length})</h3>
                        <ShortTable
                          head={<tr><th>Pet</th><th className="num">Shared by</th><th className="num">Opened by</th></tr>}
                          rows={v.shares.pets}
                          isNew={(p) => p.newShared + p.newOpened > 0}
                          row={(p) => (
                            <tr key={p.pet}>
                              <td><a href={`/animal/${p.pet}`}>{p.pet}</a>
                                {p.from.length > 0 && <span className="sub">Shared from {p.from.join(", ")}</span>}
                                {p.openedIn.length > 0 && <span className="sub">Opened in {p.openedIn.join(", ")}</span>}
                              </td>
                              <td className="num"><Num n={p.shared} fresh={p.newShared} /></td>
                              <td className="num"><Num n={p.opened} fresh={p.newOpened} /></td>
                            </tr>
                          )}
                        />
                        <p className="note">Numbers are people. Cities are PostHog&apos;s guess from the internet connection.</p>
                      </>
                    )}
                  </>
                )}
              </section>
            )}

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
                      <div className="step-top"><span>{label}</span><b><Num n={n} fresh={v.funnel.fresh[i]} /></b></div>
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
                    <h3>Pets people asked about ({v.topPets.length})</h3>
                    <ShortTable
                      head={<tr><th>Pet</th><th className="num">Message taps</th><th className="num">Text / Email</th></tr>}
                      rows={v.topPets}
                      isNew={(p) => p.newMsg + p.newContact > 0}
                      row={(p) => <tr key={p.pet}><td><a href={`/animal/${p.pet}`}>{p.pet}</a>{p.adopted && <span className="sub">Adopted</span>}</td><td className="num"><Num n={p.msg} fresh={p.newMsg} /></td><td className="num"><Num n={p.contact} fresh={p.newContact} /></td></tr>}
                    />
                  </>
                )}
              </section>
            )}

            <section>
              <h2>Logins</h2>
              {l.error ? <p className="note">{l.error}</p> : (
                <>
                  <div className="tiles">
                    <Tile n={l.accounts} fresh={l.fresh.accounts} l="Accounts" />
                    <Tile n={l.fosters} l="Fosters" />
                    <Tile n={l.signedIn7d} fresh={l.fresh.signedIn} l="Logged in, 7 days" />
                    <Tile n={l.new7d} fresh={l.fresh.accounts} l="New, 7 days" />
                  </div>
                  <h3>Latest logins</h3>
                  <div className="tabs">
                    <button className={who === "team" ? "on" : ""} aria-pressed={who === "team"} onClick={() => setWho("team")}>Admin &amp; fosters ({team.length})</button>
                    <button className={who === "members" ? "on" : ""} aria-pressed={who === "members"} onClick={() => setWho("members")}>Members ({members.length})</button>
                  </div>
                  {(who === "team" ? team : members).length === 0 ? <p className="note">Nobody has logged in yet.</p> : (
                    <ShortTable
                      key={who}
                      head={<tr><th>Who</th><th>Last login</th><th>Joined</th></tr>}
                      rows={who === "team" ? team : members}
                      isNew={(u) => u.isNew}
                      row={(u) => <tr key={u.email}><td><b>{u.name || u.email}</b>{u.isNew && <NewTag />}<span className="sub">{u.email}{u.role === "Member" ? "" : ` · ${u.role}`}</span></td><td>{when(u.last)}</td><td>{when(u.joined)}</td></tr>}
                    />
                  )}
                </>
              )}
            </section>

            <section>
              <h2>Waiting list</h2>
              {w.error ? <p className="note">{w.error}</p> : (
                <>
                  <div className="tiles">
                    <Tile n={w.active} fresh={w.fresh.active} l="On the list" />
                    <Tile n={w.pending} fresh={w.fresh.pending} l="Not confirmed yet" />
                    <Tile n={w.new7d} fresh={w.fresh.joined} l="Joined, 7 days" />
                    <Tile n={w.unsubscribed} fresh={w.fresh.unsubscribed} l="Unsubscribed" />
                  </div>
                  <div className="tiles small">
                    {Object.entries(LIST).map(([k, name]) => <Tile key={k} n={w.per[k]} fresh={w.fresh.per[k]} l={name} />)}
                  </div>
                  {v && !v.missing && !v.error && (
                    <p className="note">Pop-up bar, last 30 days: opened {v.waitlistEvents.waitlist_open || 0} times · closed {v.waitlistEvents.waitlist_dismiss || 0} · joined {v.waitlistEvents.waitlist_join || 0}</p>
                  )}
                  {w.recent.length > 0 && (
                    <>
                      <h3>Latest sign-ups ({w.recent.length})</h3>
                      <ShortTable
                        head={<tr><th>Email</th><th>Lists</th><th>Joined</th></tr>}
                        rows={w.recent}
                        isNew={(r) => r.isNew}
                        row={(r) => <tr key={r.email}><td><b>{r.email}</b>{r.isNew && <NewTag />}<span className="sub">{r.status}</span></td><td>{r.lists.join(", ")}</td><td>{when(r.joined)}</td></tr>}
                      />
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

// Shows the first 3 rows, with a button to open the rest. The button says so when a hidden row has something new.
function ShortTable({ head, rows, row, isNew, first = 3 }) {
  const [open, setOpen] = useState(false);
  const hidden = open ? 0 : rows.slice(first).filter(isNew).length;
  return (
    <>
      <table>
        {head && <thead>{head}</thead>}
        <tbody>{(open ? rows : rows.slice(0, first)).map(row)}</tbody>
      </table>
      {rows.length > first && (
        <button className="adm-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="link">{open ? "Show less" : `Show all ${rows.length}`}</span>
          {hidden > 0 && <span className="adm-new">{hidden} with new</span>}
        </button>
      )}
    </>
  );
}

function Tile({ n, l, fresh }) {
  return <div className="tile"><b><Num n={n} fresh={fresh} /></b><span>{l}</span></div>;
}

// A number that turns red, with a "+2" tag, when it grew since the last look.
function Num({ n, fresh }) {
  const text = (n ?? 0).toLocaleString();
  if (!(fresh > 0)) return text;
  return <span className="adm-up">{text}<span className="adm-new" aria-label={`${fresh} new`}>+{fresh.toLocaleString()}</span></span>;
}

// Paths come from visitors' browsers, so only link the ones that stay on this site.
function PageLink({ path }) {
  return /^\/(?![/\\])/.test(path || "") ? <Link className="adm-page" href={path} prefetch={false}>{path}</Link> : path;
}

function NewTag() {
  return <span className="adm-new">New</span>;
}
