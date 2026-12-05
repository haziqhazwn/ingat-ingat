import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { authenticateApiRequest } from "@/lib/api-auth";
import { generateLinkCode } from "@/lib/telegram/bot";

type ConnectRequestBody = {
  memberId?: string;
};

export async function POST(request: NextRequest) {
  const auth = await authenticateApiRequest(request);
  if (auth instanceof NextResponse) return auth;

  let body: ConnectRequestBody;
  try {
    body = (await request.json()) as ConnectRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.memberId) {
    return NextResponse.json({ error: "memberId is required" }, { status: 400 });
  }

  // Members can generate connect links for themselves or for Mak (whose
  // member record has no account of her own); anything else is rejected.
  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  const { data: target } = await supabase
    .from("family_members")
    .select("id, role")
    .eq("id", body.memberId)
    .maybeSingle();

  if (!target || (target.id !== auth.memberId && target.role !== "mum")) {
    return NextResponse.json(
      { error: "Tidak dibenarkan untuk ahli ini." },
      { status: 403 }
    );
  }

  const botUsername = process.env.TELEGRAM_BOT_USERNAME;
  if (!botUsername) {
    return NextResponse.json(
      { error: "TELEGRAM_BOT_USERNAME is not set" },
      { status: 500 }
    );
  }

  const linkCode = generateLinkCode();

  const { data: member, error } = await supabase
    .from("family_members")
    .update({ link_code: linkCode })
    .eq("id", body.memberId)
    .select("id, name")
    .single();

  if (error || !member) {
    return NextResponse.json(
      { error: "Family member not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({
    memberId: member.id,
    name: member.name,
    linkCode: linkCode,
    link: `https://t.me/${botUsername}?start=${linkCode}`,
  });
}
