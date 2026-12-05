import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { grantFamilyAccessFor } from "@/lib/family-session";
import { authenticateApiRequest } from "@/lib/api-auth";

const MEMBER_COLUMNS = "id, name, role, phone, telegram_chat_id, link_code";

// Session refresh only: the ?id= param must match the member already holding
// a valid signed cookie. This endpoint never grants access on its own —
// otherwise any UUID would mint a gate cookie.
export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request as Parameters<typeof authenticateApiRequest>[0]);
  if (auth instanceof NextResponse) return auth;

  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (id !== auth.memberId) {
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
    .maybeSingle();

  if (!member) {
    return NextResponse.json(
      { error: "Sesi tidak sah. Sila log masuk semula." },
      { status: 401 }
    );
  }

  // Refresh the signed cookie so a long-lived browser session keeps working
  // as long as it is actively used.
  await grantFamilyAccessFor(member.id);

  return NextResponse.json({ member });
}
