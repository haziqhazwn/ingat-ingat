import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { hasFamilyAccess } from "@/lib/family-session";
import { generateLinkCode } from "@/lib/telegram/bot";

type CreateMemberBody = {
  name?: unknown;
  role?: unknown;
};

const MAX_NAME_LENGTH = 100;

export async function GET() {
  if (!(await hasFamilyAccess())) {
    return NextResponse.json(
      { error: "Tidak dibenarkan. Sila log masuk dahulu." },
      { status: 401 }
    );
  }

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;
  const { data, error } = await supabase
    .from("family_members")
    .select("id, name, role, telegram_chat_id, link_code")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("List family members error:", error);
    return NextResponse.json(
      { error: "Tidak dapat membaca senarai ahli keluarga." },
      { status: 500 }
    );
  }

  return NextResponse.json({ members: data ?? [] });
}

export async function POST(request: Request) {
  if (!(await hasFamilyAccess())) {
    return NextResponse.json(
      { error: "Tidak dibenarkan. Sila log masuk dahulu." },
      { status: 401 }
    );
  }

  let body: CreateMemberBody;
  try {
    body = (await request.json()) as CreateMemberBody;
  } catch {
    return NextResponse.json(
      { error: "Permintaan tidak sah." },
      { status: 400 }
    );
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name === "") {
    return NextResponse.json({ error: "Nama diperlukan." }, { status: 400 });
  }
  if (name.length > MAX_NAME_LENGTH) {
    return NextResponse.json(
      { error: "Nama terlalu panjang." },
      { status: 400 }
    );
  }
  if (body.role !== "mum" && body.role !== "family") {
    return NextResponse.json(
      { error: "Peran tidak sah. Guna 'mum' atau 'family'." },
      { status: 400 }
    );
  }

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  if (body.role === "mum") {
    const { data: existingMum } = await supabase
      .from("family_members")
      .select("id")
      .eq("role", "mum")
      .maybeSingle();

    if (existingMum) {
      return NextResponse.json(
        { error: "Mak sudah didaftarkan. Setiap keluarga hanya satu Mak." },
        { status: 409 }
      );
    }
  }

  const { data: member, error } = await supabase
    .from("family_members")
    .insert({
      name,
      role: body.role,
      link_code: generateLinkCode(),
    })
    .select("id, name, role, telegram_chat_id, link_code")
    .single();

  if (error || !member) {
    console.error("Create family member error:", error);
    return NextResponse.json(
      { error: "Tidak dapat menambah ahli keluarga." },
      { status: 500 }
    );
  }

  return NextResponse.json({ member }, { status: 201 });
}
