import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { grantFamilyAccessFor } from "@/lib/family-session";
import { generateLinkCode } from "@/lib/telegram/bot";
import { hashPassword } from "@/lib/utils/passwords";

const MAX_NAME_LENGTH = 100;
const MAX_PHONE_LENGTH = 20;
const MIN_PASSWORD_LENGTH = 4;
const MAX_PASSWORD_LENGTH = 128;

type RegisterBody = {
  name?: unknown;
  phone?: unknown;
  password?: unknown;
};

const MEMBER_COLUMNS = "id, name, role, phone, telegram_chat_id, link_code";

export async function POST(request: Request) {
  let body: RegisterBody;
  try {
    body = (await request.json()) as RegisterBody;
  } catch {
    return NextResponse.json({ error: "Permintaan tidak sah." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name === "") {
    return NextResponse.json({ error: "Nama diperlukan." }, { status: 400 });
  }
  if (name.length > MAX_NAME_LENGTH) {
    return NextResponse.json({ error: "Nama terlalu panjang." }, { status: 400 });
  }

  const phone =
    typeof body.phone === "string" ? body.phone.trim() : "";
  if (phone.length > MAX_PHONE_LENGTH) {
    return NextResponse.json(
      { error: "No telefon tidak sah." },
      { status: 400 }
    );
  }

  const password =
    typeof body.password === "string" ? body.password : "";
  if (password.length < MIN_PASSWORD_LENGTH) {
    return NextResponse.json(
      { error: `Kata laluan mestilah sekurang-kurangnya ${MIN_PASSWORD_LENGTH} aksara.` },
      { status: 400 }
    );
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return NextResponse.json(
      { error: "Kata laluan terlalu panjang." },
      { status: 400 }
    );
  }

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  const { data: existingRows } = await supabase
    .from("family_members")
    .select("id, name, role, password, telegram_chat_id, link_code")
    .ilike("name", name)
    .neq("role", "mum")
    .limit(1);

  const existing = existingRows?.[0] ?? null;

  if (existing) {
    if (existing.password !== null) {
      return NextResponse.json(
        { error: "Nama ini sudah berdaftar. Sila log masuk." },
        { status: 409 }
      );
    }

    const { data: claimed, error: claimError } = await supabase
      .from("family_members")
      .update({
        password: hashPassword(password),
        phone: phone === "" ? null : phone,
        role: "anak",
      })
      .eq("id", existing.id)
      .select(MEMBER_COLUMNS)
      .single();

    if (claimError || !claimed) {
      console.error("Claim existing member error:", claimError);
      return NextResponse.json(
        { error: "Tidak dapat mendaftarkan akaun." },
        { status: 500 }
      );
    }

    await grantFamilyAccessFor(claimed.id);
    return NextResponse.json({ member: claimed }, { status: 201 });
  }

  const { data: member, error } = await supabase
    .from("family_members")
    .insert({
      name,
      role: "anak",
      phone: phone === "" ? null : phone,
      password: hashPassword(password),
      link_code: generateLinkCode(),
    })
    .select(MEMBER_COLUMNS)
    .single();

  if (error || !member) {
    console.error("Register member error:", error);
    return NextResponse.json(
      { error: "Tidak dapat mendaftarkan akaun." },
      { status: 500 }
    );
  }

  await grantFamilyAccessFor(member.id);
  return NextResponse.json({ member }, { status: 201 });
}
