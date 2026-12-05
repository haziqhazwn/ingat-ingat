import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { clearFamilyAccess, grantFamilyAccessFor } from "@/lib/family-session";
import { verifyPassword } from "@/lib/utils/passwords";

const MEMBER_COLUMNS = "id, name, role, phone, telegram_chat_id, link_code, password";

type LoginBody = {
  name?: unknown;
  password?: unknown;
};

export async function POST(request: Request) {
  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json({ error: "Permintaan tidak sah." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (name === "" || password === "") {
    return NextResponse.json(
      { error: "Nama dan kata laluan diperlukan." },
      { status: 400 }
    );
  }

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  const { data: candidates, error } = await supabase
    .from("family_members")
    .select(MEMBER_COLUMNS)
    .ilike("name", name)
    .neq("role", "mum")
    .not("password", "is", null);

  if (error) {
    console.error("Login lookup error:", error);
    return NextResponse.json(
      { error: "Tidak dapat log masuk. Sila cuba lagi." },
      { status: 500 }
    );
  }

  const match = (candidates ?? []).find(
    (candidate) =>
      typeof candidate.password === "string" &&
      verifyPassword(password, candidate.password)
  );

  if (!match) {
    return NextResponse.json(
      { error: "Nama atau kata laluan salah." },
      { status: 401 }
    );
  }

  const granted = await grantFamilyAccessFor(match.id);
  if (!granted) {
    console.error("Signing family token failed: FAMILY_AUTH_SECRET missing");
    return NextResponse.json(
      { error: "Tidak dapat log masuk. Sila cuba lagi." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    member: {
      id: match.id,
      name: match.name,
      role: match.role,
      phone: match.phone,
      telegram_chat_id: match.telegram_chat_id,
      link_code: match.link_code,
    },
  });
}

export async function DELETE() {
  return clearFamilyAccess(NextResponse.json({ ok: true }));
}
