import { NextResponse, type NextRequest } from "next/server";
import {
  FAMILY_COOKIE_NAME,
  MUM_COOKIE_NAME,
  verifyFamilyToken,
  verifyMumToken,
} from "@/lib/family-auth";

// Shared 401 body so client code gets the same "log in again" message
// regardless of which route rejects it.
const UNAUTHENTICATED_ERROR = "Tidak dibenarkan. Sila log masuk dahulu.";

export type FamilyAuth = { memberId: string };

// authenticateApiRequest returns the authed memberId, or a 401 NextResponse
// the caller should return as-is. Route handlers should type their request
// parameter as NextRequest to use this.
export async function authenticateApiRequest(
  request: NextRequest
): Promise<FamilyAuth | NextResponse> {
  const token = request.cookies.get(FAMILY_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json(
      { error: UNAUTHENTICATED_ERROR },
      { status: 401 }
    );
  }
  const result = await verifyFamilyToken(token);
  if (!result) {
    return NextResponse.json(
      { error: UNAUTHENTICATED_ERROR },
      { status: 401 }
    );
  }
  return result;
}

// authenticateAnyRequest also accepts Mum's signed device cookie. Use it on
// routes Mum's login-less pages call directly (/api/items, /api/reminders,
// /api/analyze*, /api/tts) — she has no account by product design.
export async function authenticateAnyRequest(
  request: NextRequest
): Promise<FamilyAuth | NextResponse> {
  const auth = await authenticateApiRequest(request);
  if (!(auth instanceof NextResponse)) return auth;

  const mumToken = request.cookies.get(MUM_COOKIE_NAME)?.value;
  if (mumToken && (await verifyMumToken(mumToken))) {
    return { memberId: "mum" };
  }

  return auth;
}
