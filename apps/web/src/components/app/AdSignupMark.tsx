"use client";

import { useEffect } from "react";
import { adSource } from "@/lib/ad-source";
import { supabase } from "@/lib/supabase";

/** An account just created with Apple or Google, from an ad: note where it came from, as the e-mail sign-up does. */
export function AdSignupMark() {
  useEffect(() => {
    const source = adSource();
    const sb = source && supabase();
    if (!sb) return;
    const { data } = sb.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      // only a new account: an existing pilot who clicks an ad is not a sign-up
      if (!user || user.user_metadata?.source || Date.now() - Date.parse(user.created_at) > 15 * 60_000) return;
      // outside the callback: calling Supabase from inside it can deadlock the session
      setTimeout(() => void sb.auth.updateUser({ data: { source } }).catch(() => null), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return null;
}
