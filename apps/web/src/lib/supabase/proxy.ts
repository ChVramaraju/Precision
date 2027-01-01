import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { sanitizeReturnPath } from "@/features/auth/auth-config";

const PROTECTED_PREFIX = "/workspace";
const GUEST_ONLY_PATHS = new Set(["/login", "/signup"]);

/**
 * Refreshes Supabase SSR session cookies and enforces server-side route protection.
 * Fails closed: unauthenticated visitors cannot view `/workspace/**` when auth is active.
 */
export async function updateSupabaseSession(request: NextRequest): Promise<NextResponse> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const pathname = request.nextUrl.pathname;
  const isProtected = pathname === PROTECTED_PREFIX || pathname.startsWith(`${PROTECTED_PREFIX}/`);

  if (!supabaseUrl || !supabaseKey) {
    // Allow explicit non-production preview only when opted in; production always fails closed.
    const allowLocalPreview =
      process.env.NODE_ENV !== "production" &&
      process.env.PRECISION_ALLOW_UNCONFIGURED_WORKSPACE === "true";
    if (isProtected && !allowLocalPreview) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("error", "auth_not_configured");
      loginUrl.searchParams.set("returnTo", sanitizeReturnPath(pathname));
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, {
            ...options,
            sameSite: options?.sameSite ?? "lax",
            secure: process.env.NODE_ENV === "production",
          });
        }
      },
    },
  });

  // Always verify user server-side against Supabase Auth.
  const { data, error } = await supabase.auth.getUser();
  const isAuthenticated = !error && Boolean(data.user);

  if (isProtected && !isAuthenticated) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("returnTo", sanitizeReturnPath(pathname + request.nextUrl.search));
    return NextResponse.redirect(loginUrl);
  }

  if (GUEST_ONLY_PATHS.has(pathname) && isAuthenticated) {
    const target = sanitizeReturnPath(request.nextUrl.searchParams.get("returnTo"));
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = target;
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}
