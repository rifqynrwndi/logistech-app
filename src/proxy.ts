import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { authConfigured } from "@/lib/auth-enabled";

const SESSION_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
];

export function proxy(request: NextRequest) {
  if (!authConfigured()) return NextResponse.next();

  const pathname = request.nextUrl.pathname;
  if (
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/auth/error"
  ) {
    return NextResponse.next();
  }

  const hasSession = SESSION_COOKIES.some((name) =>
    request.cookies.has(name),
  );
  if (hasSession) return NextResponse.next();

  const login = request.nextUrl.clone();
  login.pathname = "/login";
  login.search = "";
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    "/((?!api/auth|api/health|_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};
