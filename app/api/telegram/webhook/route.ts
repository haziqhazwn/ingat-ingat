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
const BAYAR_CALLBACK_PREFIX = "bayar_";
const INGAT_CALLBACK_PREFIX = "ingat_";

const MAX_LIST_ITEMS = 15;

const MAK_KEYBOARD = {
  keyboard: [["📋 Bil Saya"], ["⏰ Peringatan"], ["✅ Sudah Bayar"]],
  resize_keyboard: true,
};

const SIBLING_KEYBOARD = {
  keyboard: [["📋 Bil Mak"], ["🔔 Ingatkan Mak"], ["📊 Status"]],
  resize_keyboard: true,
};

const NOT_REGISTERED_MESSAGE =
  "Maaf, anda belum didaftarkan. Sila hubungi admin keluarga.";
const TEXT_ONLY_MESSAGE =
  "Maaf, saya hanya faham mesej teks. Sila pilih dari menu di bawah.";

type MemberRow = {
  id: string;
  name: string;
  role: string;
};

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
    } else if (update.message) {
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
  const chatId = String(message.chat.id);

  if (text.startsWith("/start")) {
    await handleStart(message);
  } else if (text === "/stop") {
    await handleStop(message);
  } else if (text.startsWith("/status")) {
    await handleStatus(message);
  } else {
    const member = await getMemberByChatId(chatId);
    if (!member) {
      await sendTelegramMessage(chatId, NOT_REGISTERED_MESSAGE);
      return;
    }

    if (isMumRole(member.role)) {
      if (text === "📋 Bil Saya") {
        await handleMakBills(chatId);
      } else if (text === "⏰ Peringatan") {
        await handleMakPeringatan(chatId);
      } else if (text === "✅ Sudah Bayar") {
        await handleMakSudahBayar(chatId);
      } else if (text === "") {
        await sendTelegramMessage(chatId, TEXT_ONLY_MESSAGE, {
          reply_markup: MAK_KEYBOARD,
        });
      } else {
        await sendTelegramMessage(
          chatId,
          `Salam Mak! 👋\n\nSila pilih dari menu di bawah ya.`,
          { reply_markup: MAK_KEYBOARD }
        );
      }
    } else {
      if (text === "📋 Bil Mak") {
        await handleSiblingBills(chatId);
      } else if (text === "🔔 Ingatkan Mak") {
        await handleSiblingIngatkan(chatId);
      } else if (text === "📊 Status") {
        await handleSiblingStatus(chatId);
      } else if (text === "") {
        await sendTelegramMessage(chatId, TEXT_ONLY_MESSAGE, {
          reply_markup: SIBLING_KEYBOARD,
        });
      } else {
        await sendTelegramMessage(
          chatId,
          `Salam ${member.name}! 👋\n\nSila pilih dari menu di bawah.`,
          { reply_markup: SIBLING_KEYBOARD }
        );
      }
    }
  }
}

async function handleStart(message: TelegramMessage) {
  const chatId = String(message.chat.id);
  const code = message.text?.trim().split(/\s+/)[1];

  if (!code) {
    const member = await getMemberByChatId(chatId);
    if (member) {
      await sendWelcome(chatId, member);
    } else {
      await sendTelegramMessage(
        chatId,
        "Sila buka aplikasi Ingat-Ingat dan guna pautan sambungan untuk mendapatkan kod anda."
      );
    }
    return;
  }

  const supabase = createAdminClient();
  const { data: member } = await supabase
    .from("family_members")
    .select("id, name, role")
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
    `Terima kasih, ${member.name}! Anda sudah disambungkan ke Ingat-Ingat. 🎉`,
    { reply_markup: isMumRole(member.role) ? MAK_KEYBOARD : SIBLING_KEYBOARD }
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
    "Sambungan Telegram anda ke Ingat-Ingat telah diputuskan. Jumpa lagi!",
    { reply_markup: { remove_keyboard: true } }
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
    await sendTelegramMessage(chatId, NOT_REGISTERED_MESSAGE);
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

async function handleMakBills(chatId: string) {
  const items = await fetchUnpaidItems();

  if (items.length === 0) {
    await sendTelegramMessage(
      chatId,
      "Tiada apa yang perlu dibimbangkan minggu ini 😊"
    );
    return;
  }

  const lines = items.map((item) => formatMakItemLine(item));
  await sendTelegramMessage(
    chatId,
    `📋 Bil yang belum bayar:\n\n${lines.join("\n")}`
  );
}

async function handleMakPeringatan(chatId: string) {
  const items = (await fetchUnpaidItems()).filter((item) => {
    if (item.due_date === null) return false;
    const days = daysUntil(item.due_date);
    return days <= 3;
  });

  if (items.length === 0) {
    await sendTelegramMessage(
      chatId,
      "Tiada apa yang perlu dibimbangkan minggu ini 😊"
    );
    return;
  }

  const lines = items.map((item) => formatMakItemLine(item));
  await sendTelegramMessage(chatId, `⏰ Peringatan\n\n${lines.join("\n")}`);
}

async function handleMakSudahBayar(chatId: string) {
  const items = await fetchUnpaidItems();

  if (items.length === 0) {
    await sendTelegramMessage(
      chatId,
      "Tiada bil yang belum bayar. Syabas Mak!"
    );
    return;
  }

  const replyMarkup = {
    inline_keyboard: items.slice(0, MAX_LIST_ITEMS).map((item) => [
      {
        text: itemButtonLabel(item),
        callback_data: `${BAYAR_CALLBACK_PREFIX}${item.id}`,
      },
    ]),
  };

  await sendTelegramMessage(chatId, "Pilih bil yang sudah bayar:", {
    reply_markup: replyMarkup,
  });
}

async function handleSiblingBills(chatId: string) {
  const supabase = createAdminClient();
  const { data: items } = await supabase
    .from("items")
    .select("id, title, amount, due_date, status, paid_by, paid_at, updated_at")
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });

  const all = items ?? [];
  if (all.length === 0) {
    await sendTelegramMessage(
      chatId,
      "Tiada bil lagi. Sila tambah dari aplikasi Ingat-Ingat ya."
    );
    return;
  }

  const unpaid = all.filter((item) => item.status !== "sudah_bayar");
  const now = new Date();
  const monthStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    1
  ).toISOString();
  const paidThisMonth = all.filter(
    (item) =>
      item.status === "sudah_bayar" &&
      (item.paid_at ?? item.updated_at) >= monthStart
  );

  const sections: string[] = ["📋 Bil Mak\n"];

  if (unpaid.length > 0) {
    const lines = unpaid
      .slice(0, MAX_LIST_ITEMS)
      .map((item) => formatSiblingUnpaidLine(item));
    if (unpaid.length > MAX_LIST_ITEMS) {
      lines.push(`… dan ${unpaid.length - MAX_LIST_ITEMS} lagi`);
    }
    sections.push(`🔴 Belum bayar:\n${lines.join("\n")}\n`);
  } else {
    sections.push("🔴 Belum bayar:\nSemua sudah dibayar! 🎉\n");
  }

  if (paidThisMonth.length > 0) {
    const lines = paidThisMonth
      .slice(0, MAX_LIST_ITEMS)
      .map((item) => formatSiblingPaidLine(item));
    if (paidThisMonth.length > MAX_LIST_ITEMS) {
      lines.push(`… dan ${paidThisMonth.length - MAX_LIST_ITEMS} lagi`);
    }
    sections.push(`✅ Sudah bayar:\n${lines.join("\n")}`);
  }

  await sendTelegramMessage(chatId, sections.join("\n").trim());
}

async function handleSiblingIngatkan(chatId: string) {
  const items = await fetchUnpaidItems();

  if (items.length === 0) {
    await sendTelegramMessage(chatId, "Semua bil sudah dibayar! Syabas! 🎉");
    return;
  }

  const replyMarkup = {
    inline_keyboard: items.slice(0, MAX_LIST_ITEMS).map((item) => [
      {
        text: itemButtonLabel(item),
        callback_data: `${INGAT_CALLBACK_PREFIX}${item.id}`,
      },
    ]),
  };

  await sendTelegramMessage(chatId, "Pilih bil untuk ingatkan Mak:", {
    reply_markup: replyMarkup,
  });
}

async function handleSiblingStatus(chatId: string) {
  const supabase = createAdminClient();
  const { data: items } = await supabase
    .from("items")
    .select("id, status, amount, due_date, paid_at, updated_at");

  const all = items ?? [];
  const unpaid = all.filter((item) => item.status !== "sudah_bayar");
  const overdue = unpaid.filter(
    (item) => item.due_date !== null && daysUntil(item.due_date) < 0
  );

  const now = new Date();
  const monthStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    1
  ).toISOString();
  const paidThisMonth = all.filter(
    (item) =>
      item.status === "sudah_bayar" &&
      (item.paid_at ?? item.updated_at) >= monthStart
  );
  const totalPaid = paidThisMonth.reduce(
    (sum, item) => sum + (item.amount ?? 0),
    0
  );

  await sendTelegramMessage(
    chatId,
    [
      "📊 Status Bil Mak",
      "",
      `🔴 Belum bayar: ${unpaid.length} bil`,
      "",
      `⚠️ Lewat: ${overdue.length} bil`,
      "",
      `✅ Sudah bayar bulan ini: ${paidThisMonth.length} bil (Jumlah: RM${totalPaid.toFixed(2)})`,
    ].join("\n")
  );
}

async function handleCallbackQuery(
  callbackQuery: NonNullable<TelegramUpdate["callback_query"]>
) {
  const data = callbackQuery.data ?? "";

  if (data.startsWith(BAYAR_CALLBACK_PREFIX)) {
    await handleBayarCallback(
      callbackQuery,
      data.slice(BAYAR_CALLBACK_PREFIX.length)
    );
  } else if (data.startsWith(INGAT_CALLBACK_PREFIX)) {
    await handleIngatCallback(
      callbackQuery,
      data.slice(INGAT_CALLBACK_PREFIX.length)
    );
  } else if (parsePaidCallbackData(data)) {
    await handlePaidCallback(callbackQuery, parsePaidCallbackData(data)!);
  } else {
    await answerCallbackQuery(callbackQuery.id);
  }
}

async function handleBayarCallback(
  callbackQuery: NonNullable<TelegramUpdate["callback_query"]>,
  itemId: string
) {
  const supabase = createAdminClient();
  const { data: item } = await supabase
    .from("items")
    .select("id, title, amount, status")
    .eq("id", itemId)
    .maybeSingle();

  if (!item) {
    await answerCallbackBestEffort(callbackQuery.id, "Item ini tidak dijumpai.");
    return;
  }

  if (item.status === "sudah_bayar") {
    await answerCallbackBestEffort(
      callbackQuery.id,
      "Item ini sudah ditanda dibayar sebelum ini."
    );
    return;
  }

  const paidAt = new Date().toISOString();
  await supabase
    .from("items")
    .update({
      status: "sudah_bayar",
      paid_by: "Mak",
      paid_at: paidAt,
      updated_at: paidAt,
    })
    .eq("id", itemId);

  await answerCallbackBestEffort(callbackQuery.id, "Alhamdulillah! ✅");

  if (callbackQuery.message) {
    await editMessageBestEffort(
      String(callbackQuery.message.chat.id),
      callbackQuery.message.message_id,
      `Alhamdulillah! ${item.title} sudah ditandai sebagai sudah bayar ✅`
    );
  }

  const amountPart =
    item.amount !== null ? ` (RM${item.amount.toFixed(2)})` : "";
  await notifySiblings(
    supabase,
    null,
    `Mak sudah bayar ${item.title}${amountPart}. Terima kasih Mak! ❤️`
  );
}

async function handleIngatCallback(
  callbackQuery: NonNullable<TelegramUpdate["callback_query"]>,
  itemId: string
) {
  const chatId = callbackQuery.message
    ? String(callbackQuery.message.chat.id)
    : null;
  if (!chatId) {
    await answerCallbackBestEffort(callbackQuery.id);
    return;
  }

  const supabase = createAdminClient();

  const { data: memberRows } = await supabase
    .from("family_members")
    .select("id, name, role, telegram_chat_id")
    .eq("telegram_chat_id", chatId)
    .order("created_at", { ascending: true })
    .limit(1);

  const sibling = memberRows?.[0] ?? null;
  if (!sibling || isMumRole(sibling.role)) {
    await answerCallbackBestEffort(callbackQuery.id);
    return;
  }

  const { data: item } = await supabase
    .from("items")
    .select("id, title, amount, due_date, status")
    .eq("id", itemId)
    .maybeSingle();

  if (!item) {
    await answerCallbackBestEffort(callbackQuery.id, "Item ini tidak dijumpai.");
    return;
  }

  if (item.status === "sudah_bayar") {
    await answerCallbackBestEffort(
      callbackQuery.id,
      "Item ini sudah ditanda dibayar sebelum ini."
    );
    return;
  }

  const { data: makRows } = await supabase
    .from("family_members")
    .select("id, name, telegram_chat_id")
    .ilike("role", "mum")
    .not("telegram_chat_id", "is", null)
    .order("created_at", { ascending: true })
    .limit(1);

  const mak = makRows?.[0] ?? null;
  if (!mak || !mak.telegram_chat_id) {
    await answerCallbackBestEffort(
      callbackQuery.id,
      "Mak belum sambungkan Telegram."
    );
    return;
  }

  const dateText =
    item.due_date !== null ? ` sebelum ${formatDateOnly(item.due_date)}` : "";
  const amountPart =
    item.amount !== null ? ` (RM${item.amount.toFixed(2)})` : "";

  try {
    await sendTelegramMessage(
      mak.telegram_chat_id,
      `Mak, ${item.title} perlu dibayar${dateText}${amountPart}. Jangan lupa ya Mak! ❤️`
    );
  } catch (error) {
    console.error("Send reminder to mak failed:", error);
    await answerCallbackBestEffort(
      callbackQuery.id,
      "Tidak dapat hantar ke Telegram Mak. Sila cuba lagi."
    );
    return;
  }

  await answerCallbackBestEffort(callbackQuery.id, "Peringatan dihantar ✅");

  if (callbackQuery.message) {
    await editMessageBestEffort(
      String(callbackQuery.message.chat.id),
      callbackQuery.message.message_id,
      `Peringatan tentang ${item.title} telah dihantar kepada Mak ✅`
    );
  }

  await notifySiblings(
    supabase,
    sibling.id,
    `${sibling.name} sudah ingatkan Mak tentang ${item.title}${amountPart}.`
  );
}

async function handlePaidCallback(
  callbackQuery: NonNullable<TelegramUpdate["callback_query"]>,
  itemId: string
) {
  const supabase = createAdminClient();
  const { data: item } = await supabase
    .from("items")
    .select("id, title, status")
    .eq("id", itemId)
    .maybeSingle();

  if (!item) {
    await answerCallbackBestEffort(callbackQuery.id, "Item ini tidak dijumpai.");
    return;
  }

  if (item.status === "sudah_bayar") {
    await answerCallbackBestEffort(
      callbackQuery.id,
      "Item ini sudah ditanda dibayar sebelum ini."
    );
    return;
  }

  await supabase
    .from("items")
    .update({ status: "sudah_bayar", updated_at: new Date().toISOString() })
    .eq("id", itemId);

  await answerCallbackBestEffort(
    callbackQuery.id,
    "Terima kasih! Sudah ditandakan sebagai sudah bayar."
  );

  const chatId = callbackQuery.message
    ? String(callbackQuery.message.chat.id)
    : null;

  if (callbackQuery.message) {
    await editMessageBestEffort(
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

async function answerCallbackBestEffort(id: string, text?: string) {
  try {
    await answerCallbackQuery(id, text);
  } catch (error) {
    console.error("answerCallbackQuery failed:", error);
  }
}

async function editMessageBestEffort(
  chatId: string,
  messageId: number,
  text: string
) {
  try {
    await editMessageText(chatId, messageId, text);
  } catch (error) {
    console.error("editMessageText failed:", error);
  }
}

async function getMemberByChatId(chatId: string): Promise<MemberRow | null> {  const supabase = createAdminClient();
  const { data: rows } = await supabase
    .from("family_members")
    .select("id, name, role")
    .eq("telegram_chat_id", chatId)
    .order("created_at", { ascending: true })
    .limit(10);

  const members = rows ?? [];
  if (members.length === 0) return null;
  return members.find((member) => isMumRole(member.role)) ?? members[0];
}

async function notifySiblings(
  supabase: ReturnType<typeof createAdminClient>,
  excludeMemberId: string | null,
  message: string
) {
  const { data: members } = await supabase
    .from("family_members")
    .select("id, name, role, telegram_chat_id")
    .not("telegram_chat_id", "is", null);

  for (const member of members ?? []) {
    if (!member.telegram_chat_id) continue;
    if (isMumRole(member.role)) continue;
    if (excludeMemberId !== null && member.id === excludeMemberId) continue;

    try {
      await sendTelegramMessage(member.telegram_chat_id, message);
    } catch (error) {
      console.error(`Notify member ${member.name} failed:`, error);
    }
  }
}

async function sendWelcome(chatId: string, member: MemberRow) {
  const isMak = isMumRole(member.role);
  await sendTelegramMessage(
    chatId,
    isMak
      ? `Salam Mak! 👋\n\nSila pilih dari menu di bawah ya.`
      : `Salam ${member.name}! 👋\n\nSila pilih dari menu di bawah.`,
    { reply_markup: isMak ? MAK_KEYBOARD : SIBLING_KEYBOARD }
  );
}

async function fetchUnpaidItems() {
  const supabase = createAdminClient();
  const { data: items } = await supabase
    .from("items")
    .select("id, title, amount, due_date, status")
    .neq("status", "sudah_bayar")
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(30);
  return items ?? [];
}

function isMumRole(role: string): boolean {
  const normalized = role.toLowerCase();
  return normalized === "mum" || normalized === "mak";
}

function daysUntil(dateText: string): number {
  return differenceInCalendarDays(parseISO(dateText), new Date());
}

function formatDateOnly(dateText: string): string {
  return format(parseISO(dateText), "d MMM yyyy", { locale: ms });
}

function formatMakItemLine(
  item: Pick<Item, "title" | "amount" | "due_date" | "status">
): string {
  const parts = [item.title];
  if (item.amount !== null) {
    parts.push(`RM${item.amount.toFixed(2)}`);
  }
  if (item.due_date) {
    parts.push(`Tarikh akhir: ${formatDueDate(item.due_date)}`);
  }
  if (item.status === "lewat") {
    parts.push("⚠️ LEWAT!");
  }
  return `• ${parts.join(" • ")}`;
}

function formatSiblingUnpaidLine(
  item: Pick<Item, "title" | "amount" | "due_date" | "status">
): string {
  const amount = item.amount !== null ? `RM${item.amount.toFixed(2)}` : "tiada jumlah";
  const datePart =
    item.due_date !== null ? `, tarikh akhir ${formatDateOnly(item.due_date)}` : "";
  const days = item.due_date !== null ? daysUntil(item.due_date) : null;
  const dayNote =
    days === null
      ? ""
      : days < 0
        ? " (LEWAT!)"
        : days === 0
          ? " (hari ini)"
          : ` (${days} hari lagi)`;
  return `• ${item.title} — ${amount}${datePart}${dayNote}`;
}

function formatSiblingPaidLine(
  item: Pick<Item, "title" | "amount" | "paid_by">
): string {
  const amount = item.amount !== null ? `RM${item.amount.toFixed(2)}` : "tiada jumlah";
  const payer = item.paid_by !== null ? ` (dibayar oleh ${item.paid_by})` : "";
  return `• ${item.title} — ${amount}${payer}`;
}

function itemButtonLabel(item: Pick<Item, "title" | "amount">): string {
  const amount = item.amount !== null ? ` - RM${item.amount}` : "";
  return `${truncate(item.title, 40)}${amount}`;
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
