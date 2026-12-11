import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { configured } from "@/lib/supabase";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", weight: ["400", "500", "600", "700", "800"] });

export const metadata = {
  metadataBase: new URL("https://cat-adoption-petsmart.vercel.app"),
  openGraph: { siteName: "Foster to Forever", title: "Foster to Forever", description: "Adoptable kittens, cats and dogs from our volunteer foster homes. Weekends at PetSmart.", images: [{ url: "/og.png", width: 1200, height: 630, alt: "Foster to Forever" }] },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  title: "Foster to Forever · Adoptable cats and dogs",
  description: "Meet adoptable kittens, cats and dogs from our volunteer foster homes. Visit us at PetSmart on weekends.",
};

export const viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        {!configured && (
          <div className="notice" style={{ margin: 0, borderRadius: 0 }}>
            Supabase is not connected yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.
          </div>
        )}
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
