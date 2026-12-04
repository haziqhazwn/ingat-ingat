import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { hasFamilyAccess } from "@/lib/family-session";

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

  const [
    { data: members, error: membersError },
    { data: items, error: itemsError },
  ] = await Promise.all([
    supabase
      .from("family_members")
      .select("id, name, role, telegram_chat_id, link_code")
      .order("created_at", { ascending: true }),
    supabase
      .from("items")
      .select("*")
      .order("due_date", { ascending: true, nullsFirst: false }),
  ]);

  if (membersError || itemsError) {
    console.error("Family summary error:", membersError, itemsError);
    return NextResponse.json(
      { error: "Tidak dapat membaca data keluarga." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    members: members ?? [],
    items: items ?? [],
    botUsername: process.env.TELEGRAM_BOT_USERNAME ?? null,
  });
}
