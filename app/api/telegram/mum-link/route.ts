import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { authenticateAnyRequest } from "@/lib/api-auth";
import { generateLinkCode } from "@/lib/telegram/bot";

type MumLinkResponse = {
  connected: boolean;
  link: string | null;
};

export async function GET(request: NextRequest) {
  const auth = await authenticateAnyRequest(request);
  if (auth instanceof NextResponse) return auth;

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  const { data: mumRows } = await supabase
    .from("family_members")
    .select("id, name, telegram_chat_id, link_code")
    .ilike("role", "mum")
    .order("created_at", { ascending: true })
    .limit(1);

  let mum = mumRows?.[0] ?? null;

  if (!mum) {
    const { data: created, error } = await supabase
      .from("family_members")
      .insert({ name: "Mak", role: "mum", link_code: generateLinkCode() })
      .select("id, name, telegram_chat_id, link_code")
      .limit(1);

    if (error || !created || created.length === 0) {
      console.error("Create mum member error:", error);
      return NextResponse.json(
        { error: "Tidak dapat menyediakan sambungan Telegram untuk Mak." },
        { status: 500 }
      );
    }
    mum = created[0];
  }

  const response: MumLinkResponse =
    mum.telegram_chat_id !== null
      ? { connected: true, link: null }
      : {
          connected: false,
          link: `https://t.me/${process.env.TELEGRAM_BOT_USERNAME}?start=${mum.link_code}`,
        };

  return NextResponse.json(response);
}
