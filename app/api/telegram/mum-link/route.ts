import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { generateLinkCode } from "@/lib/telegram/bot";

type MumLinkResponse = {
  connected: boolean;
  link: string | null;
};

export async function GET() {
  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  let { data: mum } = await supabase
    .from("family_members")
    .select("id, name, telegram_chat_id, link_code")
    .ilike("role", "mum")
    .maybeSingle();

  if (!mum) {
    const { data: created, error } = await supabase
      .from("family_members")
      .insert({ name: "Mak", role: "mum", link_code: generateLinkCode() })
      .select("id, name, telegram_chat_id, link_code")
      .maybeSingle();

    if (error || !created) {
      console.error("Create mum member error:", error);
      return NextResponse.json(
        { error: "Tidak dapat menyediakan sambungan Telegram untuk Mak." },
        { status: 500 }
      );
    }
    mum = created;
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
