import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { hasFamilyAccess } from "@/lib/family-session";
import { sendTelegramMessage } from "@/lib/telegram/bot";
import { formatMalayDate } from "@/lib/utils/dates";

const PAID_CALLBACK_PREFIX = "paid_";

type RemindBody = {
  item_id?: unknown;
  member_id?: unknown;
};

function formatItemSummary(item: {
  title: string;
  amount: number | null;
  due_date: string | null;
}): string {
  const amountText =
    item.amount !== null ? `RM${item.amount.toFixed(2)}` : "tiada jumlah";
  const dateText =
    item.due_date !== null ? formatMalayDate(item.due_date) : "tiada tarikh akhir";
  return `${item.title}, ${amountText}, tarikh akhir ${dateText}.`;
}

export async function POST(request: Request) {
  if (!(await hasFamilyAccess())) {
    return NextResponse.json(
      { error: "Tidak dibenarkan. Sila log masuk dahulu." },
      { status: 401 }
    );
  }

  let body: RemindBody;
  try {
    body = (await request.json()) as RemindBody;
  } catch {
    return NextResponse.json({ error: "Permintaan tidak sah." }, { status: 400 });
  }

  if (typeof body.item_id !== "string" || body.item_id === "") {
    return NextResponse.json({ error: "item_id diperlukan." }, { status: 400 });
  }

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  const { data: item } = await supabase
    .from("items")
    .select("id, title, amount, due_date, status")
    .eq("id", body.item_id)
    .maybeSingle();

  if (!item) {
    return NextResponse.json({ error: "Item tidak dijumpai." }, { status: 404 });
  }

  const memberId =
    typeof body.member_id === "string" && body.member_id !== ""
      ? body.member_id
      : null;

  const { data: sibling } = memberId
    ? await supabase
        .from("family_members")
        .select("id, name, telegram_chat_id")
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

  if (!sibling.telegram_chat_id) {
    return NextResponse.json(
      {
        error:
          "Telegram anda belum disambungkan. Tekan butang 'Sambung Telegram' dahulu, buka link di Telegram, dan tekan Start.",
      },
      { status: 409 }
    );
  }

  const { data: mumRows } = await supabase
    .from("family_members")
    .select("id, name, telegram_chat_id")
    .ilike("role", "mum")
    .not("telegram_chat_id", "is", null)
    .order("created_at", { ascending: true })
    .limit(1);

  const mum = mumRows?.[0] ?? null;

  if (!mum || !mum.telegram_chat_id) {
    return NextResponse.json(
      {
        error:
          "Mak belum disambungkan ke Telegram. Buka halaman 'Sambung Telegram', dapatkan kod untuk Mak, dan ikut arahan di telefon Mak.",
      },
      { status: 409 }
    );
  }

  const summaryText = formatItemSummary(item);

  try {
    await sendTelegramMessage(
      sibling.telegram_chat_id,
      `Anda ingatkan Mak tentang: ${summaryText}`
    );

    await sendTelegramMessage(
      mum.telegram_chat_id,
      `Mak, ini peringatan tentang: ${summaryText}`,
      {
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "✅ Sudah bayar",
                callback_data: `${PAID_CALLBACK_PREFIX}${item.id}`,
              },
            ],
          ],
        },
      }
    );
  } catch (error) {
    console.error("Send reminder error:", error);
    return NextResponse.json(
      { error: "Tidak dapat hantar peringatan. Sila cuba lagi." },
      { status: 500 }
    );
  }

  await supabase.from("reminders_sent").insert({
    item_id: item.id,
    member_id: sibling.id,
    reminder_type: "segera",
  });

  return NextResponse.json({ ok: true });
}
