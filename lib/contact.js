// Fetch a foster's contact details through the server, so visitors don't need to log in.
export async function getContact(fosterId) {
  try {
    const r = await fetch(`/api/contact?id=${encodeURIComponent(fosterId)}`);
    return r.ok ? await r.json() : {};
  } catch { return {}; }
}
