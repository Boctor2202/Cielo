"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AUTH_STORAGE_KEY } from "@cielo/core";
import { isCloudEnabled, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/config/site";

let client: SupabaseClient | null = null;

/** null when the cloud backend isn't configured (local mode). */
export function supabase(): SupabaseClient | null {
  if (!isCloudEnabled()) return null;
  // the session keeps the name it had under the project's own address: moving to auth.geardown.app signs no one out
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: AUTH_STORAGE_KEY } });
  return client;
}
