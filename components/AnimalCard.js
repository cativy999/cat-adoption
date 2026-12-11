import Link from "next/link";
import { Avatar, StatusChip } from "./ui";
import { ageText, sexText } from "@/lib/pets";

export default function AnimalCard({ a }) {
  return (
    <Link href={`/animal/${a.code}`} className="pcard">
      <div className="ph">
        {a.photos?.[0] ? <img src={a.photos[0]} alt={a.name} loading="lazy" /> : null}
        {a.status === "soon" && <StatusChip status={a.status} />}
        {a.status === "adopted" && <span className="adopted-tag">Adopted</span>}
      </div>
      <div className="nm"><span>{a.name}</span><span>{a.code}</span></div>
      <div className="meta">{sexText(a.sex)} · {ageText(a)}</div>
      {a.foster && (
        <div className="fos"><Avatar src={a.foster.photo_url} name={a.foster.name} size={18} /> Foster {a.foster.name}</div>
      )}
    </Link>
  );
}
