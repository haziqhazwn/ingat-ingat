import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  FAMILY_COOKIE_NAME,
  FAMILY_COOKIE_MAX_AGE,
  FAMILY_GATED_PATHS,
  MUM_COOKIE_NAME,
  verifyFamilyToken,
  verifyMumToken,
  signMumToken,
} from "@/lib/family-auth";
import { updateSession } from "@/lib/supabase/session";

// Mum's login-less pages (see PRODUCT.md): the proxy stamps a signed device
// cookie on HTML navigations so her browser's API calls pass verification,
// while raw unauthenticated API requests get 401 at the route.
const MUM_PATH_PREFIXES = [
  "/",
  "/list",
  "/manual-add",
  "/voice-add",
  "/reminder-add",
  "/result",
  "/reminders",
];

function isMumPage(pathname: string): boolean {
  return MUM_PATH_PREFIXES.some(
    (prefix) =>
      pathname === prefix ||
      (prefix === "/" ? false : pathname.startsWith(`${prefix}/`))
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (FAMILY_GATED_PATHS.includes(pathname)) {
    const token = request.cookies.get(FAMILY_COOKIE_NAME)?.value;
    const valid = token ? (await verifyFamilyToken(token)) !== null : false;
    if (!valid) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      return NextResponse.redirect(loginUrl);
    }
  }

  const response = await updateSession(request);

  if (isMumPage(pathname) && request.method === "GET") {
    const existing = request.cookies.get(MUM_COOKIE_NAME)?.value;
    if (!existing || !(await verifyMumToken(existing))) {
      const mumToken = await signMumToken();
      if (mumToken) {
        response.cookies.set(MUM_COOKIE_NAME, mumToken, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: FAMILY_COOKIE_MAX_AGE,
          secure: process.env.NODE_ENV === "production",
        });
      }
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
