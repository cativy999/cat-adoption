import { createClient } from "@supabase/supabase-js";

// The publishable (anon) key is safe to ship in the browser: Row Level Security
// in supabase/schema.sql decides what each visitor can read or change.
// Environment variables override these defaults.
export const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hrovdsymdsymhjqjwqzg.supabase.co";
export const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_ONTXsrLFpz4V3c1ihihAKw_QaiSBs5W";

export const configured = Boolean(url && key);

export const supabase = configured
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

// Phone photos are often 3–8 MB. Shrink to max 1600px JPEG so pages load fast.
async function shrink(file, max = 1600, quality = 0.85) {
  try {
    if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 600_000) return file;
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", quality));
    return blob ? new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export async function uploadPhoto(userId, original) {
  const file = await shrink(original);
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from("photos").upload(path, file, {
    cacheControl: "31536000",
    upsert: false,
    contentType: file.type || undefined,
  });
  if (error) throw error;
  return supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
}
