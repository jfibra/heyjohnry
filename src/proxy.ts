import { NextResponse, type NextRequest } from "next/server";
import { updateStudioSession } from "@/lib/supabase/proxy";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * 1. /studio/*  — refresh the Supabase session and optimistically bounce
 *    signed-out visitors to the login screen. Real authorization (active
 *    admin) is enforced again in the Studio layout and every server action.
 * 2. Public pages — apply redirects managed in Studio → SEO → Redirects.
 */

const STUDIO_PUBLIC_PATHS = ["/studio/login", "/studio/forgot-password", "/studio/auth/"];

function isStudioPublic(pathname: string) {
  return STUDIO_PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : `${p}/`));
}

function withStudioHeaders(res: NextResponse) {
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "same-origin");
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

// ---------------------------------------------------------------------------
// Redirects (cached in memory per server instance for 60s)
// ---------------------------------------------------------------------------
interface RedirectRule {
  id: string;
  source_path: string;
  destination: string;
  status_code: 301 | 302 | 307 | 308;
}

let redirectCache: { at: number; rules: Map<string, RedirectRule> } | null = null;
let inflight: Promise<Map<string, RedirectRule>> | null = null;
const REDIRECT_TTL_MS = 60_000;

async function loadRedirects(): Promise<Map<string, RedirectRule>> {
  if (redirectCache && Date.now() - redirectCache.at < REDIRECT_TTL_MS) return redirectCache.rules;
  if (inflight) return inflight;

  inflight = (async () => {
    const rules = new Map<string, RedirectRule>();
    if (isSupabaseConfigured()) {
      try {
        const res = await fetch(
          `${SUPABASE_URL}/rest/v1/redirects?select=id,source_path,destination,status_code&is_active=eq.true`,
          { headers: { apikey: SUPABASE_PUBLISHABLE_KEY }, signal: AbortSignal.timeout(1500) }
        );
        if (res.ok) {
          for (const rule of (await res.json()) as RedirectRule[]) {
            rules.set(normalizePath(rule.source_path), rule);
          }
        }
      } catch {
        // Fail open: a redirect lookup problem must never take the site down.
      }
    }
    redirectCache = { at: Date.now(), rules };
    inflight = null;
    return rules;
  })();
  return inflight;
}

function normalizePath(path: string) {
  const lower = path.toLowerCase();
  return lower.length > 1 ? lower.replace(/\/+$/, "") : lower;
}

function recordHit(id: string) {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret || !SUPABASE_URL) return;
  fetch(`${SUPABASE_URL}/rest/v1/rpc/record_redirect_hit`, {
    method: "POST",
    headers: { apikey: secret, "Content-Type": "application/json" },
    body: JSON.stringify({ p_id: id }),
    signal: AbortSignal.timeout(1500),
  }).catch(() => {});
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/studio" || pathname.startsWith("/studio/")) {
    const { response, userId } = await updateStudioSession(request);

    if (!userId && !isStudioPublic(pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = "/studio/login";
      url.search = "";
      // The connector's consent screen needs its OAuth query back after sign-in.
      const keepQuery = pathname === "/studio/connect/authorize";
      if (pathname !== "/studio") url.searchParams.set("next", keepQuery ? `${pathname}${request.nextUrl.search}` : pathname);
      const redirect = NextResponse.redirect(url);
      // carry refreshed/cleared auth cookies over to the redirect
      for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
      return withStudioHeaders(redirect);
    }

    return withStudioHeaders(response);
  }

  const rules = await loadRedirects();
  if (rules.size > 0) {
    const rule = rules.get(normalizePath(pathname));
    if (rule) {
      const destination = rule.destination.startsWith("/")
        ? new URL(rule.destination, request.url)
        : new URL(rule.destination);
      if (destination.pathname !== pathname || destination.host !== request.nextUrl.host) {
        recordHit(rule.id);
        return NextResponse.redirect(destination, rule.status_code);
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Everything except Next internals, API routes and static files
    "/((?!api/|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|txt|xml|js|css|woff2?|map|xlsx|pdf)$).*)",
  ],
};
