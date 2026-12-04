import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { hasFamilyAccess } from "@/lib/family-session";
import { sendTelegramMessage } from "@/lib/telegram/bot";
import { daysUntil, formatMalayDate } from "@/lib/utils/dates";

const PAID_CALLBACK_PREFIX = "paid_";

export async function POST(request: Request) {
  if (!(await hasFamilyAccess())) {
    return NextResponse.json(
      { error: "Tidak dibenarkan. Sila log masuk dahulu." },
      { status: 401 }
    );
  }

  let body: { item_id?: unknown };
  try {
    body = (await request.json()) as { item_id?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Permintaan tidak sah." },
      { status: 400 }
    );
  }

  if (typeof body.item_id !== "string" || body.item_id === "") {
    return NextResponse.json(
      { error: "item_id diperlukan." },
      { status: 400 }
    );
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
    return NextResponse.json(
      { error: "Item tidak dijumpai." },
      { status: 404 }
    );
  }

  const { data: mum } = await supabase
    .from("family_members")
    .select("id, name, telegram_chat_id")
    .ilike("role", "mum")
    .not("telegram_chat_id", "is", null)
    .maybeSingle();

  if (!mum || !mum.telegram_chat_id) {
    return NextResponse.json(
      {
        error:
          "Mak belum disambungkan ke Telegram. Buka halaman 'Sambung Telegram', dapatkan kod untuk Mak, dan ikut arahan di telefon Mak.",
      },
      { status: 409 }
    );
  }

  const lines = ["Ingat-Ingat", "", item.title];
  if (item.amount !== null) {
    lines.push(`Jumlah: RM${item.amount.toFixed(2)}`);
  }
  if (item.due_date) {
    const days = daysUntil(item.due_date);
    const relative =
      days < 0
        ? ` (lewat ${-days} hari)`
        : days === 0
          ? " (hari ini)"
          : ` (${days} hari lagi)`;
    lines.push(`Tarikh akhir: ${formatMalayDate(item.due_date)}${relative}`);
  }
  if (item.status === "lewat") {
    lines.push("Item ini sudah LEWAT!");
  }
  lines.push("", "Jangan lupa ya, Mak.");

  try {
    await sendTelegramMessage(mum.telegram_chat_id, lines.join("\n"), {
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
    });
  } catch (error) {
    console.error("Send reminder error:", error);
    return NextResponse.json(
      { error: "Tidak dapat hantar peringatan. Sila cuba lagi." },
      { status: 500 }
    );
  }

  await supabase.from("reminders_sent").insert({
    item_id: item.id,
    member_id: mum.id,
    reminder_type: "segera",
  });

  return NextResponse.json({ ok: true });
}
