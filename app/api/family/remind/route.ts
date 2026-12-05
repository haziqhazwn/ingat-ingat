import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { authenticateApiRequest } from "@/lib/api-auth";
import { sendTelegramMessage } from "@/lib/telegram/bot";
import { memberLanguage, type BotLang } from "@/lib/telegram/messages";
import { formatMalayDate } from "@/lib/utils/dates";

const PAID_CALLBACK_PREFIX = "paid_";

type RemindBody = {
  item_id?: unknown;
  member_id?: unknown;
};

function formatItemSummary(
  item: {
    title: string;
    amount: number | null;
    due_date: string | null;
  },
  lang: BotLang
): string {
  const amountText =
    item.amount !== null
      ? `RM${item.amount.toFixed(2)}`
      : lang === "bm"
        ? "tiada jumlah"
        : "no amount";
  const dateText =
    item.due_date !== null
      ? formatMalayDate(item.due_date, lang)
      : lang === "bm"
        ? "tiada tarikh akhir"
        : "no due date";
  const dueLabel = lang === "bm" ? "tarikh akhir" : "due date";
  return `${item.title}, ${amountText}, ${dueLabel} ${dateText}.`;
}

export async function POST(request: NextRequest) {
  const auth = await authenticateApiRequest(request);
  if (auth instanceof NextResponse) return auth;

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

  // The nudge must come from the signed-in member's own account.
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

  const { data: sibling } = memberId
    ? await supabase
        .from("family_members")
        .select("id, name, telegram_chat_id, language")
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
    .select("id, name, telegram_chat_id, language")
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

  const siblingLang = memberLanguage(sibling.language);
  const mumLang = memberLanguage(mum.language);
  const summaryText = formatItemSummary(item, siblingLang);
  const makSummaryText = formatItemSummary(item, mumLang);

  try {
    await sendTelegramMessage(
      sibling.telegram_chat_id,
      siblingLang === "bm"
        ? `Anda ingatkan Mak tentang: ${summaryText}`
        : `You reminded Mak about: ${summaryText}`
    );

    await sendTelegramMessage(
      mum.telegram_chat_id,
      mumLang === "bm"
        ? `Mak, ini peringatan tentang: ${makSummaryText}`
        : `Mak, this is a reminder about: ${makSummaryText}`,
      {
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: mumLang === "bm" ? "✅ Sudah bayar" : "✅ Paid",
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
