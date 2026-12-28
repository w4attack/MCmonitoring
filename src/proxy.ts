import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_SESSION_COOKIE } from "@/lib/auth/config";
import { decideAdminRedirect } from "@/lib/auth/redirect";

export function proxy(request: NextRequest): NextResponse {
  const decision = decideAdminRedirect(
    request.nextUrl.pathname,
    Boolean(request.cookies.get(ADMIN_SESSION_COOKIE)?.value),
  );

  if (decision.type === "redirect") {
    const url = request.nextUrl.clone();
    url.pathname = decision.location;
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
