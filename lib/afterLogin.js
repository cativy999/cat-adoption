// Remember where someone was headed when they started logging in. Normally the login link
// brings them back to /login?next=…, but if Supabase sends them to the home page instead
// (its fallback when an address isn't on its Redirect URLs list), the home page uses this.
const KEY = "after-login";

export function rememberNext(next) {
  try { localStorage.setItem(KEY, JSON.stringify({ next, at: Date.now() })); } catch {}
}

// Read it once. Forgotten after an hour, so an old, unfinished login never moves anyone.
export function takeNext() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    localStorage.removeItem(KEY);
    if (v && Date.now() - v.at < 3600e3 && /^\/(?!\/)/.test(v.next)) return v.next;
  } catch {}
  return null;
}
