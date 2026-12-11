// Link previews (iMessage, WhatsApp, Facebook…) show the animal's cover photo.
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hrovdsymdsymhjqjwqzg.supabase.co";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_ONTXsrLFpz4V3c1ihihAKw_QaiSBs5W";

export async function generateMetadata({ params }) {
  const { code } = await params;
  const CODE = String(code).toUpperCase().replace(/[^A-Z0-9]/g, "");
  try {
    const r = await fetch(`${URL_}/rest/v1/animals?code=eq.${CODE}&select=name,code,species,photos,description&limit=1`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
      next: { revalidate: 300 },
    });
    const [a] = r.ok ? await r.json() : [];
    if (!a) return { title: `Pet ${CODE} · Foster to Forever` };
    const title = `Meet ${a.name} · ${a.code}`;
    const description = (a.description || `${a.name} is looking for a home. Visit us at PetSmart on weekends.`).slice(0, 180);
    const images = a.photos?.[0] ? [{ url: a.photos[0], alt: a.name }] : ["/img/" + (a.species === "dog" ? "puppy" : "kitten") + ".jpg"];
    return {
      title: `${title} · Foster to Forever`,
      description,
      openGraph: { title, description, images, type: "website", siteName: "Foster to Forever" },
      twitter: { card: "summary_large_image", title, description, images },
    };
  } catch {
    return { title: `Pet ${CODE} · Foster to Forever` };
  }
}

export default function Layout({ children }) {
  return children;
}
