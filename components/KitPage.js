"use client";
import Link from "next/link";
import posthog from "posthog-js";
import Header from "@/components/Header";
import { Icon } from "@/components/ui";
import { storeOf } from "@/lib/kits";
import "./kit.css";

// A starter kit page: a short list of things to get, and why. The list is in lib/kits.js.
export default function KitPage({ kit }) {
  const links = kit.groups.flatMap((g) => g.items).map((i) => i.link).filter(Boolean);
  const amazon = links.some((l) => storeOf(l) === "Amazon");
  const track = (item, store) => { try { posthog.capture("kit_click", { kit: kit.key, item, store }); } catch {} };

  return (
    <main>
      <Header back="/list/kittens" line />
      <div className="narrow kit">
        <h1>{kit.title}</h1>
        <p className="kit-intro">{kit.intro}</p>
        {links.length > 0 && (
          <p className="kit-note">
            I run this site and may earn a small commission if you buy from these links. It doesn&apos;t change what you pay.
            {amazon && " As an Amazon Associate I earn from qualifying purchases."}
          </p>
        )}

        {kit.groups.map((g) => (
          <section key={g.title}>
            <h2>{g.title}</h2>
            <ul>
              {g.items.map((it) => {
                const store = storeOf(it.link);
                return (
                  <li key={it.id}>
                    <img src={it.img} alt="" width={88} height={88} />
                    <div>
                      <h3>{it.name}</h3>
                      <p>{it.why}</p>
                      <p className="kit-pick">{it.pick}</p>
                      {it.link && (
                        <a className="kit-link" href={it.link} target="_blank" rel="sponsored noopener" onClick={() => track(it.id, store)} aria-label={`${it.pick}${store ? ` on ${store}` : ""}`}>
                          {store ? `See it on ${store}` : "See it"}{Icon.chevron(14)}
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        <p className="kit-tip"><b>Good to know</b>{kit.tip}</p>
        <Link className="btn ghost block" href="/list/kittens">Meet our kittens</Link>
      </div>
    </main>
  );
}
