import { fetchWithLimit, supabase } from "./supabase";

// Call one of our own API routes as the logged-in person. Returns { ok, data, error }.
export async function authFetch(path, { method = "GET", body } = {}) {
  const send = (token) =>
    fetchWithLimit(path, {
      method,
      headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }, 30_000).catch(() => null);
  const { data: s } = await supabase.auth.getSession();
  const token = s.session?.access_token;
  let r = await send(token);
  // A saved login can go stale while the tab sleeps: get a fresh one and try once more.
  if (r?.status === 401) {
    const { data: f, error } = await supabase.auth.refreshSession();
    let fresh = f.session?.access_token;
    if (!fresh) {
      // Another tab may have just renewed it.
      const { data: now } = await supabase.auth.getSession();
      if (now.session && now.session.access_token !== token) fresh = now.session.access_token;
    }
    if (fresh) r = await send(fresh);
    // Supabase itself refused to renew it: the login was ended somewhere else. Log out here too,
    // so the page asks them to log in instead of looking logged in while nothing loads.
    else if (["AuthApiError", "AuthSessionMissingError"].includes(error?.name) && error.status !== 429) await supabase.auth.signOut({ scope: "local" });
  }
  const data = await r?.json().catch(() => null);
  return { ok: Boolean(r?.ok), data, error: r?.ok ? null : data?.error || "Something went wrong. Please try again." };
}
