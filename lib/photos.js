import { url } from "./supabase";

// Pet photos are saved up to 1600px, which is far more than a card needs. The site's own
// image resizer (/_next/image, set up in next.config.mjs) makes a small copy the first time
// one is asked for and keeps it, so old and new photos both work and nothing extra is stored.
// The width has to be listed in next.config.mjs. One width everywhere means one copy per photo.
export const SMALL_WIDTH = 640;
const OURS = `${url}/storage/v1/object/public/photos/`;

export const smallPhoto = (src) =>
  src?.startsWith(OURS) ? `/_next/image?url=${encodeURIComponent(src)}&w=${SMALL_WIDTH}&q=75` : src;
