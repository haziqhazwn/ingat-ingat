import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { authenticateApiRequest } from "@/lib/api-auth";
import { sendTelegramMessage } from "@/lib/telegram/bot";
import {
  isMakBotRole,
  memberLanguage,
  siblingPaidForMak,
  siblingPaidMessage,
} from "@/lib/telegram/messages";

type MarkPaidBody = {
  item_id?: unknown;
  member_id?: unknown;
};

const MAK_NOT_CONNECTED_WARNING =
  "Mak belum sambung Telegram. Sila mak sambungkan dahulu.";

export async function POST(request: NextRequest) {
  const auth = await authenticateApiRequest(request);
  if (auth instanceof NextResponse) return auth;

  let body: MarkPaidBody;
  try {
    body = (await request.json()) as MarkPaidBody;
  } catch {
    return NextResponse.json({ error: "Permintaan tidak sah." }, { status: 400 });
  }

  if (typeof body.item_id !== "string" || body.item_id === "") {
    return NextResponse.json({ error: "item_id diperlukan." }, { status: 400 });
  }

  // The payer must be the signed-in member: the token binds the action to
  // the account that performed it, not whoever the client claims.
  const memberId =
    typeof body.member_id === "string" && body.member_id !== ""
      ? body.member_id
      : null;

  if (!memberId || memberId !== auth.memberId) {
    return NextResponse.json(
      { error: "Sesi tidak sah. Sila log masuk semula." },
      { status: 401 }
    );
  }

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  const { data: item } = await supabase
    .from("items")
    .select("id, title, amount, status")
    .eq("id", body.item_id)
    .maybeSingle();

  if (!item) {
    return NextResponse.json({ error: "Item tidak dijumpai." }, { status: 404 });
  }

  if (item.status === "sudah_bayar") {
    return NextResponse.json(
      { error: "Item ini sudah ditanda sudah bayar." },
      { status: 409 }
    );
  }

  const { data: sibling } = memberId
    ? await supabase
        .from("family_members")
        .select("id, name, role")
        .eq("id", memberId)
        .neq("role", "mum")
        .maybeSingle()
    : { data: null };

  if (!sibling) {
    return NextResponse.json(
      { error: "Sesi tidak sah. Sila log masuk semula." },
      { status: 401 }
    );
  }

  const paidAt = new Date().toISOString();

  const { data: updatedItem, error: updateError } = await supabase
    .from("items")
    .update({
      status: "sudah_bayar",
      paid_by: sibling.name,
      paid_at: paidAt,
      updated_at: paidAt,
    })
    .eq("id", item.id)
    .select()
    .single();

  if (updateError || !updatedItem) {
    console.error("Mark paid error:", updateError);
    return NextResponse.json(
      { error: "Tidak dapat menanda item sebagai sudah bayar." },
      { status: 500 }
    );
  }

  const { data: members } = await supabase
    .from("family_members")
    .select("id, name, role, telegram_chat_id, language")
    .order("created_at", { ascending: true });

  const allMembers = members ?? [];
  const mak = allMembers.find(
    (member) => isMakBotRole(member.role) && member.telegram_chat_id !== null
  );
  const otherSiblings = allMembers.filter(
    (member) =>
      !isMakBotRole(member.role) &&
      member.telegram_chat_id !== null &&
      member.id !== sibling.id
  );

  let warning: string | null = null;

  if (mak && mak.telegram_chat_id) {
    try {
      await sendTelegramMessage(
        mak.telegram_chat_id,
        siblingPaidForMak(memberLanguage(mak.language), {
          name: sibling.name,
          title: item.title,
          amount: item.amount,
        })
      );
    } catch (error) {
      console.error("Notify mak of payment error:", error);
      warning = "Status disimpan, tetapi Mak tidak dapat dimaklumkan melalui Telegram. Sila cuba lagi.";
    }
  } else {
    warning = MAK_NOT_CONNECTED_WARNING;
  }

  for (const member of otherSiblings) {
    if (!member.telegram_chat_id) continue;
    try {
      await sendTelegramMessage(
        member.telegram_chat_id,
        siblingPaidMessage(memberLanguage(member.language), {
          name: sibling.name,
          title: item.title,
          amount: item.amount,
        })
      );
    } catch (error) {
      console.error(`Notify sibling ${member.name} of payment error:`, error);
    }
  }

  return NextResponse.json({ ok: true, item: updatedItem, warning });
}
