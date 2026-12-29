import { supabase } from "./supabase";

// Pet videos: one short, silent clip per pet. Everything happens on the foster's own device
// before upload: cut to CLIP_SECONDS, shrink, and drop the sound and the hidden details phones
// save in a video (like where it was filmed). About 0.75 MB per clip.
export const CLIP_SECONDS = 5;
const SHORT_SIDE = 540;
const BITRATE = 1_200_000;

// The video tool is big, so it only loads when a foster picks a video.
const load = () => import("mediabunny");

// Video needs two columns (supabase/migrations/2026-12-29-pet-videos.sql).
// Until they exist, the form simply doesn't offer video.
export async function videoReady() {
  const { error } = await supabase.from("animals").select("video_url,video_poster").limit(1);
  return !error;
}

// Opens a picked file. Throws if this browser can't read it.
export async function openVideo(file) {
  const M = await load();
  const input = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track || !(await track.canDecode())) throw new Error("unreadable");
  const duration = await track.computeDuration();
  if (!(duration > 0)) throw new Error("unreadable");
  return { M, input, track, duration };
}

// Small still pictures for the strip, one at a time as they're ready.
export async function* stills({ M, track }, times) {
  const sink = new M.CanvasSink(track, { width: 96, height: 96, fit: "cover" });
  for await (const f of sink.canvasesAtTimestamps(times)) yield f ? await jpeg(f.canvas, 0.6) : null;
}

const jpeg = (canvas, quality) =>
  canvas.convertToBlob ? canvas.convertToBlob({ type: "image/jpeg", quality }) : new Promise((r) => canvas.toBlob(r, "image/jpeg", quality));

// Cuts and shrinks. onStart gets a function that stops the work.
export async function makeClip({ M, input, track }, start, length, { onProgress, onStart }) {
  const w = await track.getDisplayWidth();
  const h = await track.getDisplayHeight();
  const scale = Math.min(1, SHORT_SIDE / Math.min(w, h));
  const even = (n) => Math.max(2, Math.round((n * scale) / 2) * 2);
  const size = { width: even(w), height: even(h), fit: "fill" };
  const output = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: new M.BufferTarget() });
  const conv = await M.Conversion.init({
    input,
    output,
    trim: { start, end: start + length },
    tags: {},
    audio: { discard: true },
    // H.264 plays on every phone, whatever the original was (iPhones often film in HEVC).
    video: { ...size, frameRate: 30, codec: "avc", bitrate: BITRATE, forceTranscode: true, allowTransformationMetadata: false },
  });
  if (!conv.isValid) throw new Error("can't convert");
  conv.onProgress = onProgress;
  onStart(() => conv.cancel());
  await conv.execute();
  const first = await new M.CanvasSink(track, size).getCanvas(start);
  return { video: new Blob([output.target.buffer], { type: "video/mp4" }), poster: await jpeg(first.canvas, 0.8) };
}

const FOLDER = "/storage/v1/object/public/photos/";

export async function uploadClip(userId, clip) {
  const name = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const put = async (path, blob) => {
    const { error } = await supabase.storage.from("photos").upload(path, blob, { cacheControl: "31536000", upsert: false, contentType: blob.type });
    if (error) throw error;
    return supabase.storage.from("photos").getPublicUrl(path).data.publicUrl;
  };
  const video_poster = await put(`${name}-video.jpg`, clip.poster);
  const video_url = await put(`${name}.mp4`, clip.video);
  return { video_url, video_poster };
}

// A removed or replaced video shouldn't stay online. Best effort: people can only delete their own files.
export async function deleteClip(...urls) {
  const paths = urls.filter((u) => u?.includes(FOLDER)).map((u) => decodeURIComponent(u.split(FOLDER)[1]));
  if (paths.length) await supabase.storage.from("photos").remove(paths).catch(() => {});
}
