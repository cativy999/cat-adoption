import { supabase } from "./supabase";

// Call one of our own API routes as the logged-in person. Returns { ok, data, error }.
export async function authFetch(path, { method = "GET", body } = {}) {
  const send = (token) =>
    fetch(path, {
      method,
      headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => null);
  const { data: s } = await supabase.auth.getSession();
  let r = await send(s.session?.access_token);
  // A saved login can go stale while the tab sleeps: get a fresh one and try once more.
  if (r?.status === 401) {
    const { data: f } = await supabase.auth.refreshSession();
    if (f.session) r = await send(f.session.access_token);
  }
  const data = await r?.json().catch(() => null);
  return { ok: Boolean(r?.ok), data, error: r?.ok ? null : data?.error || "Something went wrong. Please try again." };
}
