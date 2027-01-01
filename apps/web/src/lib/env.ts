import { z } from "zod";

/**
 * Validated schema for public browser-exposed environment variables.
 * Never add provider secrets, database credentials, or Supabase service-role keys here.
 */
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.string().trim().min(1).default("Precision"),
  NEXT_PUBLIC_API_BASE_URL: z.string().trim().url().default("http://localhost:8000/api/v1"),
  NEXT_PUBLIC_SUPABASE_URL: z.union([z.literal(""), z.string().trim().url()]).default(""),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().default(""),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

/** Parse and validate public environment variables with safe development defaults. */
export function parsePublicEnv(raw: Record<string, string | undefined>): PublicEnv {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_APP_NAME: raw.NEXT_PUBLIC_APP_NAME || undefined,
    NEXT_PUBLIC_API_BASE_URL: raw.NEXT_PUBLIC_API_BASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_URL: raw.NEXT_PUBLIC_SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: raw.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  });
}

export const publicEnv: PublicEnv = parsePublicEnv({
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
  NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
});
