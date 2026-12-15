"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Header from "@/components/Header";
import AnimalCard from "@/components/AnimalCard";
import { Avatar, Sheet } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { loadAnimals } from "@/lib/pets";
import { supabase } from "@/lib/supabase";
import { COORDINATOR, usesCoordinator } from "@/lib/coordinator";
import "../../list/list.css";

export default function FosterPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [p, setP] = useState(undefined);
  const [animals, setAnimals] = useState([]);
  const [contact, setContact] = useState(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.from("profiles").select("id,name,photo_url,is_foster,is_admin").eq("id", id).maybeSingle().then(({ data }) => setP(data));
    loadAnimals(supabase, "*, foster:profiles!animals_foster_id_fkey(id,name,photo_url)", (q) => q.eq("foster_id", id).order("created_at", { ascending: false })).then(setAnimals);
  }, [id]);

  if (p === undefined) return <main><Header back="/" backOnly /><div className="empty">Loading…</div></main>;
  if (!p) return <main><Header back="/" backOnly /><div className="empty">We couldn&apos;t find this foster.</div></main>;

  const name = (p.name || "Foster").split(" ")[0];
  const looking = animals.filter((a) => a.status !== "adopted");
  const homed = animals.filter((a) => a.status === "adopted");

  async function openMessage() {
    const { data } = await supabase.from("contacts").select("email,phone").eq("user_id", p.id).maybeSingle();
    setContact(data || {});
  }

  return (
    <main>
      <Header back="/" backOnly />
      <div className="wrap" style={{ paddingBottom: 56 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", paddingTop: 16 }}>
          <Avatar src={p.photo_url} name={name} size={96} />
          <h1 style={{ fontSize: 28, fontWeight: 700, marginTop: 14 }}>{name}</h1>
          <div style={{ fontSize: 14, color: "var(--soft)", marginTop: 4 }}>Foster · {looking.length} looking for homes{homed.length ? ` · ${homed.length} adopted` : ""}</div>
          <div style={{ marginTop: 16 }}>
            {user ? (
              <button className="btn" onClick={openMessage}>Message {name}</button>
            ) : (
              <Link className="btn" href={`/login?next=/foster/${p.id}`}>Message {name}</Link>
            )}
          </div>
        </div>

        <h2 style={{ fontSize: 20, fontWeight: 700, marginTop: 36, marginBottom: 14 }}>{name}&apos;s animals</h2>
        {looking.length === 0 && <div className="hint">No animals looking for homes right now.</div>}
        <div className="grid">{looking.map((a) => <AnimalCard key={a.id} a={a} hideFoster />)}</div>

        {homed.length > 0 && (
          <div className="homed">
            <h2>Found their homes <span>{homed.length}</span></h2>
            <p>Happy endings from {name} 🧡</p>
            <div className="grid">{homed.map((a) => <AnimalCard key={a.id} a={a} hideFoster />)}</div>
          </div>
        )}
      </div>

      {contact && (
        <Sheet title={`Message ${name}`} onClose={() => setContact(null)}>
          {contact.phone && usesCoordinator(p.id) && <p className="hint" style={{ marginTop: 12 }}>The number below is for {COORDINATOR.name}, {COORDINATOR.role}.</p>}
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 16 }}>
            {contact.phone && <a className="btn block" href={`sms:${contact.phone}`}>Text {contact.phone}</a>}
            {contact.email && <a className={"btn block" + (contact.phone ? " ghost" : "")} href={`mailto:${contact.email}?subject=${encodeURIComponent("About your foster animals")}`}>Email {contact.email}</a>}
            {!contact.phone && !contact.email && <div className="hint">{name} hasn&apos;t added contact details yet.</div>}
          </div>
        </Sheet>
      )}
    </main>
  );
}
