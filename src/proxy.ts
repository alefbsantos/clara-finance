import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isAuthEnabled, SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

// Rotas liberadas sem sessão: tela de login, API de login e webhook da Pluggy
// (este valida o próprio segredo).
const PUBLIC_PATHS = ["/login", "/api/auth/login", "/api/webhooks/pluggy"];

export function proxy(request: NextRequest) {
  if (!isAuthEnabled()) return NextResponse.next();
  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`)))
    return NextResponse.next();
  if (verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value))
    return NextResponse.next();
  if (pathname.startsWith("/api/"))
    return NextResponse.json({ error: "Faça login." }, { status: 401 });
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:png|jpg|jpeg|webp|svg|ico|gif|woff2?|json|txt)$).*)",
  ],
};
