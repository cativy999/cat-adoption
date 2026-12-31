const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hrovdsymdsymhjqjwqzg.supabase.co";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The design case study is a plain page in public/, so it has no site header and no analytics.
  // Nothing on the site links to it.
  async rewrites() {
    return [{ source: "/case-study", destination: "/case-study/index.html" }];
  },
  // Small copies of pet photos (lib/photos.js). Only our own photos, in one size, so nobody
  // else can use up the free monthly allowance. Uploaded photos never change, so keep copies a year.
  images: {
    remotePatterns: [new URL(`${supabaseUrl}/storage/v1/object/public/photos/**`)],
    localPatterns: [],
    deviceSizes: [640],
    imageSizes: [],
    qualities: [75],
    minimumCacheTTL: 31536000,
  },
};
export default nextConfig;
