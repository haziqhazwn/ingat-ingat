import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { hasFamilyAccess } from "@/lib/family-session";
import { generateLinkCode } from "@/lib/telegram/bot";

type ConnectRequestBody = {
  memberId?: string;
};

export async function POST(request: Request) {
  if (!(await hasFamilyAccess())) {
    return NextResponse.json(
      { error: "Tidak dibenarkan. Sila log masuk dahulu." },
      { status: 401 }
    );
  }

  let body: ConnectRequestBody;
  try {
    body = (await request.json()) as ConnectRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.memberId) {
    return NextResponse.json({ error: "memberId is required" }, { status: 400 });
  }

  const botUsername = process.env.TELEGRAM_BOT_USERNAME;
  if (!botUsername) {
    return NextResponse.json(
      { error: "TELEGRAM_BOT_USERNAME is not set" },
      { status: 500 }
    );
  }

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;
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
