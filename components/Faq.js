import Link from "next/link";
import { FEES, MEET_HOURS, categoryOf, locationsOf } from "@/lib/pets";

const and = (list) => new Intl.ListFormat("en-US").format(list);

// Common questions on a pet's page. Prices and places come from lib/pets.js,
// so changing them there updates the answers here too.
function questionsFor(a, who) {
  const fee = FEES[a.species];
  const adopted = a.status === "adopted";
  const locs = locationsOf(a);
  const walkIn = locs.filter((l) => !l.appointment);
  const appt = locs.filter((l) => l.appointment);
  const cat = categoryOf(a);

  return [
    adopted && {
      q: `Is ${a.name} still looking for a home?`,
      a: <>No, {a.name} has been adopted. <Link className="link" href={`/list/${cat.slug}`}>See more {cat.name.toLowerCase()}</Link></>,
    },
    fee && {
      q: "How much is the adoption fee?",
      a: `${fee.price}. That includes ${and(fee.includes.map((i) => i.label.toLowerCase()))}.`,
    },
    fee?.pair && { q: `Can I adopt two ${a.species}s?`, a: `Yes, the fee is ${fee.pair} for both.` },
    !adopted && {
      q: `Where can I meet ${a.name}?`,
      a: [
        walkIn.length > 0 && `At PetSmart in ${and(walkIn.map((l) => `${l.name} on ${l.when}`))}, ${MEET_HOURS}.`,
        appt.length > 0 && `${walkIn.length ? "" : "At PetSmart in "}${and(appt.map((l) => l.name))}${walkIn.length ? " is" : ","} by appointment.`,
        `Message ${who} first ${walkIn.length ? `to check ${a.name} will be there` : "to set up a time"}.`,
      ].filter(Boolean).join(" "),
    },
    !adopted && {
      q: `How do I ask about ${a.name}?`,
      a: `Tap “Message ${who}” and mention ${a.name}'s ID, ${a.code}. You don't need to log in. You can also log in and leave a comment below.`,
    },
  ].filter(Boolean);
}

export default function Faq({ a, who }) {
  return (
    <div className="block faq">
      <h2>Common questions</h2>
      <div className="faq-list">
        {questionsFor(a, who).map(({ q, a: answer }) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
