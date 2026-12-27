import KitPage from "@/components/KitPage";
import { KITTEN_KIT } from "@/lib/kits";

const title = "Kitten starter kit";
const description = "First time with a kitten? The few things you need for the first weeks, and why.";

export const metadata = {
  title: `${title} · Foster to Forever`,
  description,
  openGraph: { title, description, type: "website", siteName: "Foster to Forever", images: [{ url: "/og.png", width: 1200, height: 630, alt: "Foster to Forever" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
};

export default function Page() {
  return <KitPage kit={KITTEN_KIT} />;
}
