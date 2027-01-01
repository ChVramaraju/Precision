import { NextResponse, type NextRequest } from "next/server";
import { sanitizeReturnPath } from "@/features/auth/auth-config";
import { getSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Official PKCE callback handler for Supabase Auth (Google OAuth, email verify, recovery).
 * Never logs authorization codes, tokens, or provider error descriptions.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code")?.trim() ?? "";
  const errorParam = searchParams.get("error")?.trim().toLowerCase() ?? "";
  const nextParam = searchParams.get("next") ?? searchParams.get("returnTo");
  const safeNext = sanitizeReturnPath(nextParam);

  if (errorParam) {
    const mappedError = errorParam === "access_denied" ? "oauth_cancelled" : "oauth_error";
    return NextResponse.redirect(`${origin}/login?error=${mappedError}`);
  }

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=oauth_error`);
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(`${origin}/login?error=auth_not_configured`);
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/login?error=oauth_error`);
  }

  return NextResponse.redirect(`${origin}${safeNext}`);
}
