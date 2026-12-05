import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import {
  FAMILY_COOKIE_MAX_AGE,
  FAMILY_COOKIE_NAME,
  signFamilyToken,
  verifyFamilyToken,
} from "@/lib/family-auth";

// Shared cookie attributes for both grant and clear: sameSite lax keeps the
// cookie working for normal top-level navigation from the Telegram app etc.
const baseCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  secure: process.env.NODE_ENV === "production",
} as const;

export async function hasFamilyAccess(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(FAMILY_COOKIE_NAME)?.value;
  if (!token) return false;
  return (await verifyFamilyToken(token)) !== null;
}

export async function getFamilyMemberId(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(FAMILY_COOKIE_NAME)?.value;
  if (!token) return null;
  return (await verifyFamilyToken(token))?.memberId ?? null;
}

export async function grantFamilyAccessFor(
  memberId: string
): Promise<boolean> {
  const token = await signFamilyToken(memberId);
  if (token === null) return false;
  const cookieStore = await cookies();
  cookieStore.set(FAMILY_COOKIE_NAME, token, {
    ...baseCookieOptions,
    maxAge: FAMILY_COOKIE_MAX_AGE,
  });
  return true;
}

export async function grantFamilyAccess(
  response: NextResponse,
  memberId: string
): Promise<NextResponse> {
  const token = await signFamilyToken(memberId);
  if (token === null) return response;
  response.cookies.set(FAMILY_COOKIE_NAME, token, {
    ...baseCookieOptions,
    maxAge: FAMILY_COOKIE_MAX_AGE,
  });
  return response;
}

export function clearFamilyAccess(response: NextResponse): NextResponse {
  response.cookies.set(FAMILY_COOKIE_NAME, "", {
    ...baseCookieOptions,
    maxAge: 0,
  });
  return response;
}
