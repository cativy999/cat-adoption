import posthog from "posthog-js";

// The header needs to know whether someone got here from inside the site or opened this page from a link.
window.__entryPath = window.location.pathname;
// If the connection stalls, a tapped link would otherwise wait forever and the page looks frozen.
// Still on the same page after 8 seconds: open the link the ordinary way instead.
let stuck;
export function onRouterTransitionStart(href, type) {
  window.__inSite = true;
  clearTimeout(stuck);
  const from = window.location.pathname;
  const to = new URL(href, window.location.href);
  if (type === "traverse" || to.pathname === from) return;
  stuck = setTimeout(() => {
    if (window.location.pathname === from) window.location[type === "replace" ? "replace" : "assign"](to.href);
  }, 8000);
}

// Public project token (safe to ship to the browser). Can be overridden in Vercel with NEXT_PUBLIC_POSTHOG_KEY.
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY || "phc_CTvGn5DMsn9AguKhApB7wozPECd7iiSounVT9Qbnrwjb";

// Opening any page once with ?me=1 marks this browser as the owner's, so it is never counted again
// (no login needed). ?me=0 undoes it. The mark is removed from the address so it isn't passed on.
const url = new URL(window.location.href);
const me = url.searchParams.get("me");
if (me !== null) {
  if (me === "0") localStorage.removeItem("no-count");
  else localStorage.setItem("no-count", "1");
  url.searchParams.delete("me");
  window.history.replaceState(window.history.state, "", url);
}
const notCounted = localStorage.getItem("no-count") === "1";

// The coordinator's private page (/foster-list/…) is never tracked or recorded: it shows phone numbers,
// and its address is the key to open it.
if (!notCounted && !window.location.pathname.startsWith("/foster-list/")) posthog.init(key, {
  api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
  defaults: "2025-05-24", // pageviews + page leaves on every client-side navigation
  capture_pageview: "history_change",
  autocapture: true,
  disable_session_recording: false,
  person_profiles: "identified_only",
});
