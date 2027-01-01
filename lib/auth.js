"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import posthog from "posthog-js";
import { supabase } from "./supabase";

// Site owner's own accounts: once one of these logs in, this browser stops sending analytics (stays off after logout too).
const ANALYTICS_EXCLUDED_EMAILS = ["cativy999@hotmail.com", "ivoryivy333@gmail.com"];

const AuthCtx = createContext({ user: null, profile: null, loading: true, failed: false, refresh: () => {} });

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(Boolean(supabase));

  const [failed, setFailed] = useState(false); // couldn't load the profile, and there's no earlier copy to show

  const latest = useRef(null); // who we're loading for, so a slow answer can't bring back someone who logged out

  const loadProfile = useCallback(async (u) => {
    latest.current = u?.id ?? null;
    if (!u) { setProfile(null); setFailed(false); return; }
    const { data, error } = await supabase.from("profiles").select("*").eq("id", u.id).maybeSingle();
    if (latest.current !== u.id) return;
    // This also runs each time someone comes back to the tab. If the connection isn't back yet,
    // keep the profile we have: clearing it would swap the page they're on for "Loading…".
    setProfile((p) => (error ? (p?.id === u.id ? p : null) : data));
    setFailed(Boolean(error));
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data }) => {
      const u = data.session?.user ?? null;
      setUser(u);
      await loadProfile(u);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const u = session?.user ?? null;
      setUser((old) => (old && old.id === u?.id && old.email === u.email ? old : u)); // same person: nothing to reload
      loadProfile(u);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  useEffect(() => {
    const email = user?.email?.toLowerCase();
    if (email && ANALYTICS_EXCLUDED_EMAILS.includes(email) && posthog.__loaded && !posthog.has_opted_out_capturing()) {
      posthog.opt_out_capturing();
    }
  }, [user]);

  const refresh = useCallback(() => loadProfile(user), [user, loadProfile]);
  return <AuthCtx.Provider value={{ user, profile, loading, failed, refresh }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
export const canAdd = (p) => Boolean(p && (p.is_foster || p.is_admin));
