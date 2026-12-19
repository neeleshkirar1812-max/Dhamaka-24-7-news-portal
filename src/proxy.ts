import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { AUTH_COOKIE_NAME, USE_SECURE_AUTH_COOKIE } from "@/lib/env";

function withSecurityHeaders(req: NextRequest, res: NextResponse): NextResponse {
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  const isHttps =
    req.nextUrl.protocol === "https:" ||
    req.headers.get("x-forwarded-proto") === "https";
  if (isHttps) {
    res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  return res;
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isAdminPage = pathname.startsWith("/admin");
  const isAdminApi = pathname.startsWith("/api/admin");

  if (!isAdminPage && !isAdminApi) {
    return withSecurityHeaders(req, NextResponse.next());
  }

  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
    cookieName: AUTH_COOKIE_NAME,
    secureCookie: USE_SECURE_AUTH_COOKIE,
  });

  if (pathname === "/admin/login") {
    if (token) {
      return withSecurityHeaders(req, NextResponse.redirect(new URL("/admin", req.url)));
    }
    return withSecurityHeaders(req, NextResponse.next());
  }

  if (!token) {
    if (isAdminApi) {
      return withSecurityHeaders(
        req,
        NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      );
    }
    const loginUrl = new URL("/admin/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return withSecurityHeaders(req, NextResponse.redirect(loginUrl));
  }

  return withSecurityHeaders(req, NextResponse.next());
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|uploads/|ads\\.txt|robots\\.txt|sitemap\\.xml|news-sitemap\\.xml|rss\\.xml).*)",
  ],
};
