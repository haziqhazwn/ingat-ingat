import { NextResponse } from "next/server";
import { clearFamilyAccess, grantFamilyAccessFor } from "@/lib/family-session";

export async function POST(request: Request) {
  let body: { code?: unknown };
  try {
    body = (await request.json()) as { code?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Permintaan tidak sah." },
      { status: 400 }
    );
  }

  const expected = process.env.FAMILY_ACCESS_CODE;
  if (!expected) {
    return NextResponse.json(
      { error: "Kod akses keluarga belum ditetapkan." },
      { status: 500 }
    );
  }

  if (typeof body.code !== "string" || body.code !== expected) {
    return NextResponse.json(
      { error: "Kod salah. Sila cuba lagi." },
      { status: 401 }
    );
  }

  // No member account is tied to the code login, so the token subject is the
  // shared "code" identity; it still requires the valid code to obtain.
  const granted = await grantFamilyAccessFor("code");
  if (!granted) {
    console.error("Signing family token failed: FAMILY_AUTH_SECRET missing");
    return NextResponse.json(
      { error: "Tidak dapat log masuk. Sila cuba lagi." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  return clearFamilyAccess(NextResponse.json({ ok: true }));
}
