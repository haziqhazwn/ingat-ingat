import { NextResponse } from "next/server";
import {
  FAMILY_COOKIE_NAME,
  FAMILY_COOKIE_VALUE,
} from "@/lib/family-auth";

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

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

  const res = NextResponse.json({ ok: true });
  res.cookies.set(FAMILY_COOKIE_NAME, FAMILY_COOKIE_VALUE, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(FAMILY_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
