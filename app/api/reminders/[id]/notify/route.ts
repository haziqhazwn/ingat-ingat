import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { authenticateApiRequest } from "@/lib/api-auth";
import { sendTelegramMessage } from "@/lib/telegram/bot";
import {
  memberLanguage,
  personalReminderFromSibling,
} from "@/lib/telegram/messages";
import { formatMalayDate } from "@/lib/utils/dates";

type NotifyBody = {
  member_id?: unknown;
};

export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/reminders/[id]/notify">
) {
  const auth = await authenticateApiRequest(request);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;

  let body: NotifyBody;
  try {
    body = (await request.json()) as NotifyBody;
  } catch {
    return NextResponse.json({ error: "Permintaan tidak sah." }, { status: 400 });
  }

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

  const { data: reminder } = await supabase
    .from("reminders")
    .select("id, title, reminder_date")
    .eq("id", id)
    .maybeSingle();

  if (!reminder) {
    return NextResponse.json(
      { error: "Peringatan tidak dijumpai." },
      { status: 404 }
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
          "Mak belum disambungkan ke Telegram. Buka halaman 'Sambung Telegram' dahulu.",
      },
      { status: 409 }
    );
  }

  const mumLang = memberLanguage(mum.language);

  try {
    await sendTelegramMessage(
      mum.telegram_chat_id,
      personalReminderFromSibling(mumLang, {
        name: sibling.name,
        title: reminder.title,
        date: formatMalayDate(reminder.reminder_date, mumLang),
      })
    );
  } catch (error) {
    console.error("Send personal reminder notification error:", error);
    return NextResponse.json(
      { error: "Tidak dapat hantar peringatan. Sila cuba lagi." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
