import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { publicEnv } from "@/lib/env";

export function isSupabaseServerConfigured(): boolean {
  return Boolean(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL.trim() && publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY.trim(),
  );
}

/**
 * Creates a request-scoped server Supabase client wired to Next.js cookies.
 * Always use `supabase.auth.getUser()` (never trust `getSession()` alone server-side).
 */
export async function getSupabaseServerClient(): Promise<SupabaseClient | null> {
  if (!isSupabaseServerConfigured()) return null;
  const cookieStore = await cookies();

  return createServerClient(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, {
                ...options,
                sameSite: options?.sameSite ?? "lax",
                secure: process.env.NODE_ENV === "production",
              });
            }
          } catch {
            // Ignored when called from a Server Component render (proxy handles cookie writes).
          }
        },
      },
    },
  );
}

export async function getServerAuthenticatedUser(): Promise<User | null> {
  const client = await getSupabaseServerClient();
  if (!client) return null;
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}
