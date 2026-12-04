import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import {
  FAMILY_COOKIE_MAX_AGE,
  FAMILY_COOKIE_NAME,
  FAMILY_COOKIE_VALUE,
} from "@/lib/family-auth";

export async function hasFamilyAccess(): Promise<boolean> {
  const cookieStore = await cookies();
  return cookieStore.get(FAMILY_COOKIE_NAME)?.value === FAMILY_COOKIE_VALUE;
}

export function grantFamilyAccess(response: NextResponse): NextResponse {
  response.cookies.set(FAMILY_COOKIE_NAME, FAMILY_COOKIE_VALUE, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: FAMILY_COOKIE_MAX_AGE,
  });
  return response;
}

export function clearFamilyAccess(response: NextResponse): NextResponse {
  response.cookies.set(FAMILY_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
