// Keeps an unfinished pet form on this device, so a frozen tab, a reload or an ended login
// never loses what someone typed. One draft per person and pet; gone once the pet is saved.
const KEEP_DAYS = 14;
const keyOf = (userId, code) => `pet-draft:${userId}:${code || "new"}`;

// `base` is the saved pet's updated_at: if the pet changed since, the draft is out of date.
export function readDraft(userId, code, base = null) {
  try {
    const d = JSON.parse(localStorage.getItem(keyOf(userId, code)));
    if (d?.f && d.base === base && Date.now() - d.at < KEEP_DAYS * 864e5) return d;
  } catch {}
  return null;
}

export function writeDraft(userId, code, draft) {
  try { localStorage.setItem(keyOf(userId, code), JSON.stringify({ ...draft, at: Date.now() })); } catch {}
}

export function clearDraft(userId, code) {
  try { localStorage.removeItem(keyOf(userId, code)); } catch {}
}
