import Logo from "@/components/Logo";
import { capacityText, homeText, SPECIES, telHref } from "@/lib/fosterApply";
import { adminDb } from "@/lib/server";
import "../foster-list.css";

export const dynamic = "force-dynamic";
// The address is the key to this page: keep it out of search engines and out of the "came from" of other sites.
export const metadata = { title: "People who want to foster · Foster to Forever", description: "Private list for the foster coordinator.", robots: { index: false, follow: false }, referrer: "no-referrer" };

async function load(token) {
  if (!/^[\w-]{32,64}$/.test(token)) return null;
  const { data, error } = await adminDb()
    .from("foster_shares")
    .select("foster_share_people(foster_applications(id,name,phone,city,species,capacity,home,created_at))")
    .eq("token", token)
    .is("turned_off_at", null)
    .maybeSingle();
  if (error) throw new Error(`foster list: ${error.message}`);
  return data && data.foster_share_people.map((p) => p.foster_applications).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

// What the coordinator sees from the link an admin sends. No login.
export default async function FosterList({ params }) {
  const people = await load((await params).token);
  return (
    <main>
      <header className="hdr line"><span className="brand flist-brand"><Logo size={20} />Foster to Forever</span></header>
      <div className="narrow flist">
        {!people ? (
          <div className="empty"><b>This link is off.</b><br />Ask the person who sent it for a new one.</div>
        ) : (
          <>
            <h1>People who want to foster</h1>
            <p className="flist-sub">{people.length === 1 ? "1 person" : `${people.length} people`}. Please keep these phone numbers private.</p>
            {people.map((p) => (
              <article key={p.id} className="flist-card">
                <h2>{p.name}</h2>
                <dl>
                  <div><dt>Can foster</dt><dd>{SPECIES[p.species]}</dd></div>
                  <div><dt>Room for</dt><dd>{capacityText(p.capacity)}</dd></div>
                  <div><dt>Lives in</dt><dd>{p.city}</dd></div>
                  <div><dt>At home</dt><dd>{homeText(p.home)}</dd></div>
                  <div><dt>Phone</dt><dd><a href={`tel:${telHref(p.phone)}`}>{p.phone}</a></dd></div>
                </dl>
                <a className="btn block" href={`sms:${telHref(p.phone)}`}>Text {p.name}</a>
              </article>
            ))}
          </>
        )}
      </div>
    </main>
  );
}
