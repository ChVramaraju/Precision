import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";

let cachedClient: SupabaseClient | null = null;

export function isSupabasePublicConfigured(): boolean {
  return Boolean(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL.trim() && publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY.trim(),
  );
}

/**
 * Returns the singleton browser Supabase client using official @supabase/ssr cookie storage.
 * Returns null cleanly when public Supabase env vars are not configured (never fakes a client).
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabasePublicConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createBrowserClient(
      publicEnv.NEXT_PUBLIC_SUPABASE_URL,
      publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    );
  }
  return cachedClient;
}
