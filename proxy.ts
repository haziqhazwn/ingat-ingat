import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  FAMILY_COOKIE_NAME,
  FAMILY_COOKIE_VALUE,
  FAMILY_GATED_PATHS,
} from "@/lib/family-auth";
import { updateSession } from "@/lib/supabase/session";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    FAMILY_GATED_PATHS.includes(pathname) &&
    request.cookies.get(FAMILY_COOKIE_NAME)?.value !== FAMILY_COOKIE_VALUE
  ) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
