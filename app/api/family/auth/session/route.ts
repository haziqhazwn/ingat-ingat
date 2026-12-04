import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { grantFamilyAccess } from "@/lib/family-session";

const MEMBER_COLUMNS = "id, name, role, phone, telegram_chat_id, link_code";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json(
      { error: "Sesi tidak sah. Sila log masuk semula." },
      { status: 401 }
    );
  }

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  const { data: member } = await supabase
    .from("family_members")
    .select(MEMBER_COLUMNS)
    .eq("id", id)
    .neq("role", "mum")
    .not("password", "is", null)
    .maybeSingle();

  if (!member) {
    return NextResponse.json(
      { error: "Sesi tidak sah. Sila log masuk semula." },
      { status: 401 }
    );
  }

  return grantFamilyAccess(NextResponse.json({ member }));
}
