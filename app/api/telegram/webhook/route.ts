import { NextResponse } from "next/server";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { ms } from "date-fns/locale";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  answerCallbackQuery,
  editMessageText,
  sendTelegramMessage,
} from "@/lib/telegram/bot";
import type { Item } from "@/lib/supabase/types";

type TelegramChat = {
  id: number;
};

type TelegramMessage = {
  message_id: number;
  chat: TelegramChat;
  text?: string;
};

type TelegramUpdate = {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: {
    id: string;
    data?: string;
    message?: TelegramMessage;
  };
};

const PAID_CALLBACK_PREFIXES = ["paid_", "paid:", "sudah_bayar:"];

export async function POST(request: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (
    secret &&
    request.headers.get("x-telegram-bot-api-secret-token") !== secret
  ) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  try {
    if (update.callback_query) {
      await handleCallbackQuery(update.callback_query);
    } else if (update.message?.text) {
      await handleMessage(update.message);
    }
  } catch (error) {
    console.error("Telegram webhook error:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

async function handleMessage(message: TelegramMessage) {
  const text = message.text?.trim() ?? "";

  if (text.startsWith("/start")) {
    await handleStart(message);
  } else if (text === "/stop") {
    await handleStop(message);
  } else if (text.startsWith("/status")) {
    await handleStatus(message);
  } else {
    await sendTelegramMessage(
      String(message.chat.id),
      "Perintah yang tersedia:\n\n/status — senarai item yang belum selesai\n/stop — putuskan sambungan"
    );
  }
}

async function handleStart(message: TelegramMessage) {
  const chatId = String(message.chat.id);
  const code = message.text?.trim().split(/\s+/)[1];

  if (!code) {
    await sendTelegramMessage(
      chatId,
      "Sila buka aplikasi Ingat-Ingat dan guna pautan sambungan untuk mendapatkan kod anda."
    );
    return;
  }

  const supabase = createAdminClient();
  const { data: member } = await supabase
    .from("family_members")
    .select("id, name")
    .eq("link_code", code)
    .maybeSingle();

  if (!member) {
    await sendTelegramMessage(
      chatId,
      "Kod tidak sah. Sila minta kod baru dari aplikasi."
    );
    return;
  }

  await supabase
    .from("family_members")
    .update({ telegram_chat_id: chatId })
    .eq("id", member.id);

  await sendTelegramMessage(
    chatId,
    `Terima kasih, ${member.name}! Anda sudah disambungkan ke Ingat-Ingat.`
  );
}

async function handleStop(message: TelegramMessage) {
  const chatId = String(message.chat.id);
  const supabase = createAdminClient();

  await supabase
    .from("family_members")
    .update({ telegram_chat_id: null })
    .eq("telegram_chat_id", chatId);

  await sendTelegramMessage(
    chatId,
    "Sambungan Telegram anda ke Ingat-Ingat telah diputuskan. Jumpa lagi!"
  );
}

async function handleStatus(message: TelegramMessage) {
  const chatId = String(message.chat.id);
  const supabase = createAdminClient();

  const { data: member } = await supabase
    .from("family_members")
    .select("id, name")
    .eq("telegram_chat_id", chatId)
    .maybeSingle();

  if (!member) {
    await sendTelegramMessage(
      chatId,
      "Anda belum disambungkan. Sila guna pautan dari aplikasi Ingat-Ingat dahulu."
    );
    return;
  }

  const { data: items } = await supabase
    .from("items")
    .select("id, title, amount, due_date, status")
    .in("status", ["belum_bayar", "lewat"])
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(10);

  if (!items || items.length === 0) {
    await sendTelegramMessage(
      chatId,
      `Semua sudah selesai, ${member.name}! Tiada item yang tertunggak.`
    );
    return;
  }

  const lines = items.map((item) => formatItemLine(item));
  const replyMarkup = {
    inline_keyboard: items.map((item) => [
      {
        text: `Sudah bayar: ${truncate(item.title, 30)}`,
        callback_data: `paid_${item.id}`,
      },
    ]),
  };

  await sendTelegramMessage(
    chatId,
    `Item yang belum selesai:\n\n${lines.join("\n")}`,
    { reply_markup: replyMarkup }
  );
}

async function handleCallbackQuery(
  callbackQuery: NonNullable<TelegramUpdate["callback_query"]>
) {
  const data = callbackQuery.data ?? "";
  const itemId = parsePaidCallbackData(data);

  if (!itemId) {
    await answerCallbackQuery(callbackQuery.id);
    return;
  }

  const supabase = createAdminClient();
  const { data: item } = await supabase
    .from("items")
    .select("id, title, status")
    .eq("id", itemId)
    .maybeSingle();

  if (!item) {
    await answerCallbackQuery(callbackQuery.id, "Item ini tidak dijumpai.");
    return;
  }

  if (item.status === "sudah_bayar") {
    await answerCallbackQuery(
      callbackQuery.id,
      "Item ini sudah ditanda dibayar sebelum ini."
    );
    return;
  }

  await supabase
    .from("items")
    .update({ status: "sudah_bayar", updated_at: new Date().toISOString() })
    .eq("id", itemId);

  await answerCallbackQuery(
    callbackQuery.id,
    "Terima kasih! Sudah ditandakan sebagai sudah bayar."
  );

  const chatId = callbackQuery.message
    ? String(callbackQuery.message.chat.id)
    : null;

  if (callbackQuery.message) {
    await editMessageText(
      String(callbackQuery.message.chat.id),
      callbackQuery.message.message_id,
      `Terima kasih! ${item.title} sudah ditandakan sebagai sudah bayar.`
    );
  }

  const { data: members } = await supabase
    .from("family_members")
    .select("id, name, telegram_chat_id")
    .not("telegram_chat_id", "is", null);

  const tapper =
    (members ?? []).find(
      (member) => chatId !== null && member.telegram_chat_id === chatId
    ) ?? null;
  const notification = `Ingat-Ingat: ${item.title} sudah ditandakan sudah bayar${tapper ? ` oleh ${tapper.name}` : ""}.`;

  for (const member of members ?? []) {
    if (!member.telegram_chat_id || member.telegram_chat_id === chatId) {
      continue;
    }
    try {
      await sendTelegramMessage(member.telegram_chat_id, notification);
    } catch (error) {
      console.error(`Notify member ${member.name} failed:`, error);
    }
  }
}

function parsePaidCallbackData(data: string): string | null {
  for (const prefix of PAID_CALLBACK_PREFIXES) {
    if (data.startsWith(prefix) && data.length > prefix.length) {
      return data.slice(prefix.length);
    }
  }
  return null;
}

function formatItemLine(item: Pick<Item, "title" | "amount" | "due_date" | "status">): string {
  const parts = [item.title];

  if (item.amount !== null) {
    parts.push(`RM${item.amount.toFixed(2)}`);
  }

  if (item.due_date) {
    parts.push(formatDueDate(item.due_date));
  }

  if (item.status === "lewat") {
    parts.push("LEWAT");
  }

  return `• ${parts.join(" — ")}`;
}

function formatDueDate(dueDate: string): string {
  const date = parseISO(dueDate);
  const formatted = format(date, "d MMM yyyy", { locale: ms });
  const daysLeft = differenceInCalendarDays(date, new Date());

  if (daysLeft === 0) {
    return `${formatted} (hari ini)`;
  }
  if (daysLeft < 0) {
    return `${formatted} (lewat ${-daysLeft} hari)`;
  }
  return `${formatted} (${daysLeft} hari lagi)`;
}

function truncate(text: string, maxLength: number): string {
  return text.length <= maxLength ? text : `${text.slice(0, maxLength - 1)}…`;
}
