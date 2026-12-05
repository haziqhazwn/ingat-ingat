import { NextResponse } from "next/server";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { enGB, ms } from "date-fns/locale";
import { createAdminClient } from "@/lib/supabase/admin";
import { extractReminderDraft } from "@/lib/ai/reminder-extract";
import {
  answerCallbackQuery,
  editMessageText,
  sendTelegramMessage,
  setBotCommands,
} from "@/lib/telegram/bot";
import {
  addNewReminderButton,
  addReminderPrompt,
  answerAlreadyPaid,
  answerBillPaid,
  answerItemNotFound,
  answerMakNotConnected,
  answerReminderSent,
  answerSendFailed,
  allPaidMessage,
  billPaidConfirmation,
  chooseBillToPay,
  chooseBillToRemind,
  connected,
  dayNote,
  dueDateLabel,
  invalidCode,
  isMakBotRole,
  itemButtonLabel,
  languageKeyboard,
  languageSelected,
  makBillsTitle,
  makReminder3Days,
  memberLanguage,
  menuForRole,
  moreItems,
  noActiveReminders,
  noAmountLabel,
  noItemsMessage,
  noUnpaidBills,
  notRegistered,
  nothingToWorry,
  paidByLabel,
  paidHeader,
  reminderAdded,
  reminderListHeader,
  reminderParseFailed,
  reminderSentConfirmation,
  siblingRemindedMessage,
  makPaidMessage,
  selectLanguagePrompt,
  startWithoutCode,
  statusOverdueCount,
  statusPaidCount,
  statusTitle,
  statusUnpaidCount,
  stopMessage,
  textOnly,
  unpaidBillsHeader,
  unpaidHeader,
  viewBillsButton,
  welcome,
  type BotLang,
} from "@/lib/telegram/messages";
import type { Item, Reminder } from "@/lib/supabase/types";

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
const LANG_CALLBACK_PREFIX = "lang_";
const TAMBAH_PERINGATAN_CALLBACK = "tambah_peringatan";
const LIHAT_BIL_CALLBACK = "lihat_bil";

const MAX_LIST_ITEMS = 15;

const MAK_MENU_TEXTS = ["📋 Bil Saya", "⏰ Peringatan", "✅ Sudah Bayar", "📋 My Bills", "⏰ Reminders", "✅ Paid"];
const SIBLING_MENU_TEXTS = ["📋 Bil Mak", "🔔 Ingatkan Mak", "📊 Status", "📋 Mak's Bills", "🔔 Remind Mak"];

const pendingReminderInput = new Set<string>();
let botCommandsRegistered = false;

type MemberRow = {
  id: string;
  name: string;
  role: string;
  language: string | null;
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

  await ensureBotCommands();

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

async function ensureBotCommands() {
  if (botCommandsRegistered) return;
  botCommandsRegistered = true;
  try {
    await setBotCommands();
  } catch (error) {
    botCommandsRegistered = false;
    console.error("setBotCommands failed:", error);
  }
}

async function handleMessage(message: TelegramMessage) {
  const text = message.text?.trim() ?? "";
  const chatId = String(message.chat.id);
  const command = text.startsWith("/")
    ? text.split(/\s+/)[0].split("@")[0].toLowerCase()
    : null;

  if (command === "/start") {
    await handleStart(message);
    return;
  }
  if (command === "/stop") {
    await handleStop(message);
    return;
  }
  if (command === "/status") {
    await handleStatus(message);
    return;
  }

  const member = await getMemberByChatId(chatId);
  if (!member) {
    await sendTelegramMessage(chatId, notRegistered("bm"));
    return;
  }

  const lang = memberLanguage(member.language);
  const isMak = isMakBotRole(member.role);
  const menuTexts = isMak ? MAK_MENU_TEXTS : SIBLING_MENU_TEXTS;

  if (command === "/bil") {
    if (isMak) {
      await handleMakBills(chatId, lang);
    } else {
      await handleSiblingBills(chatId, lang);
    }
    return;
  }

  if (command === "/peringatan") {
    await handlePeringatanList(chatId, lang);
    return;
  }

  if (command === "/tambah_peringatan") {
    await startTambahPeringatan(chatId, lang);
    return;
  }

  if (pendingReminderInput.has(chatId) && text !== "" && !command) {
    pendingReminderInput.delete(chatId);
    await handleReminderText(chatId, lang, text);
    return;
  }

  if (text === "") {
    await sendTelegramMessage(chatId, textOnly(lang), {
      reply_markup: menuForRole(lang, isMak),
    });
  } else if (menuTexts.includes(text)) {
    if (isMak) {
      if (text === "📋 Bil Saya" || text === "📋 My Bills") {
        await handleMakBills(chatId, lang);
      } else if (text === "⏰ Peringatan" || text === "⏰ Reminders") {
        await handlePeringatanList(chatId, lang);
      } else {
        await handleMakSudahBayar(chatId, lang);
      }
    } else {
      if (text === "📋 Bil Mak" || text === "📋 Mak's Bills") {
        await handleSiblingBills(chatId, lang);
      } else if (text === "🔔 Ingatkan Mak" || text === "🔔 Remind Mak") {
        await handleSiblingIngatkan(chatId, lang);
      } else {
        await handleSiblingStatus(chatId, lang);
      }
    }
  } else {
    await sendTelegramMessage(chatId, welcome(lang, isMak, member.name), {
      reply_markup: menuForRole(lang, isMak),
    });
  }
}

async function startTambahPeringatan(chatId: string, lang: BotLang) {
  pendingReminderInput.add(chatId);
  await sendTelegramMessage(chatId, addReminderPrompt(lang));
}

async function handleReminderText(
  chatId: string,
  lang: BotLang,
  text: string
) {
  let draft: Awaited<ReturnType<typeof extractReminderDraft>>;
  try {
    draft = await extractReminderDraft(text);
  } catch (error) {
    console.error("Extract reminder from text failed:", error);
    pendingReminderInput.add(chatId);
    await sendTelegramMessage(chatId, reminderParseFailed(lang));
    return;
  }

  if (!draft.title || !draft.date) {
    pendingReminderInput.add(chatId);
    await sendTelegramMessage(chatId, reminderParseFailed(lang));
    return;
  }

  const supabase = createAdminClient();
  const mumId = await getMumMemberId(supabase);

  const { error: insertError } = await supabase.from("reminders").insert({
    title: draft.title,
    reminder_date: draft.date,
    created_by: mumId,
    status: "aktif",
  });

  if (insertError) {
    console.error("Insert reminder from Telegram failed:", insertError);
    await sendTelegramMessage(
      chatId,
      lang === "bm"
        ? "Maaf, tidak dapat menyimpan peringatan. Sila cuba lagi."
        : "Sorry, could not save the reminder. Please try again."
    );
    return;
  }

  await sendTelegramMessage(
    chatId,
    reminderAdded(lang, {
      title: draft.title,
      date: formatDateOnly(draft.date, lang),
    })
  );
}

async function getMumMemberId(
  supabase: ReturnType<typeof createAdminClient>
): Promise<string | null> {
  const { data: mumRows } = await supabase
    .from("family_members")
    .select("id")
    .ilike("role", "mum")
    .order("created_at", { ascending: true })
    .limit(1);
  return mumRows?.[0]?.id ?? null;
}

async function handlePeringatanList(chatId: string, lang: BotLang) {
  const supabase = createAdminClient();
  const { data: reminders } = await supabase
    .from("reminders")
    .select("id, title, reminder_date, status")
    .eq("status", "aktif")
    .order("reminder_date", { ascending: true })
    .limit(MAX_LIST_ITEMS);

  const active = (reminders ?? []) as Reminder[];

  if (active.length === 0) {
    await sendTelegramMessage(chatId, noActiveReminders(lang));
    return;
  }

  const lines = active.map((reminder) =>
    formatReminderLine(reminder, lang)
  );
  const replyMarkup = {
    inline_keyboard: [
      [
        { text: addNewReminderButton(lang), callback_data: TAMBAH_PERINGATAN_CALLBACK },
        { text: viewBillsButton(lang), callback_data: LIHAT_BIL_CALLBACK },
      ],
    ],
  };

  await sendTelegramMessage(
    chatId,
    `${reminderListHeader(lang)}\n\n${lines.join("\n")}`,
    { reply_markup: replyMarkup }
  );
}

function formatReminderLine(reminder: Reminder, lang: BotLang): string {
  const dateText = formatDateOnly(reminder.reminder_date, lang);
  const days = daysUntil(reminder.reminder_date);
  return `• ${reminder.title} — ${dateText} ${dayNote(lang, days)}`;
}

async function handleStart(message: TelegramMessage) {
  const chatId = String(message.chat.id);
  const code = message.text?.trim().split(/\s+/)[1];

  if (!code) {
    const member = await getMemberByChatId(chatId);
    if (member) {
      const lang = memberLanguage(member.language);
      const isMak = isMakBotRole(member.role);
      await sendTelegramMessage(chatId, welcome(lang, isMak, member.name), {
        reply_markup: menuForRole(lang, isMak),
      });
    } else {
      await sendTelegramMessage(chatId, startWithoutCode("bm"));
    }
    return;
  }

  const supabase = createAdminClient();
  const { data: member } = await supabase
    .from("family_members")
    .select("id, name, role, language")
    .eq("link_code", code)
    .maybeSingle();

  if (!member) {
    await sendTelegramMessage(chatId, invalidCode("bm"));
    return;
  }

  await supabase
    .from("family_members")
    .update({ telegram_chat_id: chatId })
    .eq("id", member.id);

  await sendTelegramMessage(chatId, connected("bm", member.name));
  await sendTelegramMessage(chatId, selectLanguagePrompt(), {
    reply_markup: languageKeyboard(),
  });
}

async function handleStop(message: TelegramMessage) {
  const chatId = String(message.chat.id);
  const supabase = createAdminClient();

  const member = await getMemberByChatId(chatId);
  const lang = member ? memberLanguage(member.language) : "bm";

  await supabase
    .from("family_members")
    .update({ telegram_chat_id: null })
    .eq("telegram_chat_id", chatId);

  await sendTelegramMessage(chatId, stopMessage(lang), {
    reply_markup: { remove_keyboard: true },
  });
}

async function handleStatus(message: TelegramMessage) {
  const chatId = String(message.chat.id);
  const supabase = createAdminClient();

  const { data: member } = await supabase
    .from("family_members")
    .select("id, name, role, language")
    .eq("telegram_chat_id", chatId)
    .order("created_at", { ascending: true })
    .limit(1);

  const found = member?.[0] ?? null;
  if (!found) {
    await sendTelegramMessage(chatId, notRegistered("bm"));
    return;
  }

  const lang = memberLanguage(found.language);

  const { data: items } = await supabase
    .from("items")
    .select("id, title, amount, due_date, status")
    .in("status", ["belum_bayar", "lewat"])
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(10);

  if (!items || items.length === 0) {
    const doneText =
      lang === "bm"
        ? `Semua sudah selesai, ${found.name}! Tiada item yang tertunggak.`
        : `All done, ${found.name}! No outstanding items.`;
    await sendTelegramMessage(chatId, doneText);
    return;
  }

  const paidButtonText = lang === "bm" ? "Sudah bayar" : "Mark paid";
  const lines = items.map((item) => formatItemLine(item, lang));
  const replyMarkup = {
    inline_keyboard: items.map((item) => [
      {
        text: `${paidButtonText}: ${item.title.slice(0, 30)}`,
        callback_data: `paid_${item.id}`,
      },
    ]),
  };

  const header =
    lang === "bm" ? "Item yang belum selesai:" : "Outstanding items:";
  await sendTelegramMessage(chatId, `${header}\n\n${lines.join("\n")}`, {
    reply_markup: replyMarkup,
  });
}

async function handleMakBills(chatId: string, lang: BotLang) {
  const items = await fetchUnpaidItems();

  if (items.length === 0) {
    await sendTelegramMessage(chatId, nothingToWorry(lang));
    return;
  }

  const lines = items.map((item) => formatMakItemLine(item, lang));
  await sendTelegramMessage(
    chatId,
    `${unpaidBillsHeader(lang)}\n\n${lines.join("\n")}`
  );
}

async function handleMakSudahBayar(chatId: string, lang: BotLang) {
  const items = await fetchUnpaidItems();

  if (items.length === 0) {
    await sendTelegramMessage(chatId, noUnpaidBills(lang));
    return;
  }

  const replyMarkup = {
    inline_keyboard: items.slice(0, MAX_LIST_ITEMS).map((item) => [
      {
        text: itemButtonLabel(item.title, item.amount),
        callback_data: `${BAYAR_CALLBACK_PREFIX}${item.id}`,
      },
    ]),
  };

  await sendTelegramMessage(chatId, chooseBillToPay(lang), {
    reply_markup: replyMarkup,
  });
}

async function handleSiblingBills(chatId: string, lang: BotLang) {
  const supabase = createAdminClient();
  const { data: items } = await supabase
    .from("items")
    .select("id, title, amount, due_date, status, paid_by, paid_at, updated_at")
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });

  const all = items ?? [];
  if (all.length === 0) {
    await sendTelegramMessage(chatId, noItemsMessage(lang));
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

  const sections: string[] = [makBillsTitle(lang), ""];

  if (unpaid.length > 0) {
    const lines = unpaid
      .slice(0, MAX_LIST_ITEMS)
      .map((item) => formatSiblingUnpaidLine(item, lang));
    if (unpaid.length > MAX_LIST_ITEMS) {
      lines.push(moreItems(lang, unpaid.length - MAX_LIST_ITEMS));
    }
    sections.push(`${unpaidHeader(lang)}\n${lines.join("\n")}`);
  } else {
    sections.push(`${unpaidHeader(lang)}\n${allPaidMessage(lang)}`);
  }

  if (paidThisMonth.length > 0) {
    const lines = paidThisMonth
      .slice(0, MAX_LIST_ITEMS)
      .map((item) => formatSiblingPaidLine(item, lang));
    if (paidThisMonth.length > MAX_LIST_ITEMS) {
      lines.push(moreItems(lang, paidThisMonth.length - MAX_LIST_ITEMS));
    }
    sections.push(`${paidHeader(lang)}\n${lines.join("\n")}`);
  }

  await sendTelegramMessage(chatId, sections.join("\n\n").trim());
}

async function handleSiblingIngatkan(chatId: string, lang: BotLang) {
  const items = await fetchUnpaidItems();

  if (items.length === 0) {
    await sendTelegramMessage(chatId, noUnpaidBills(lang));
    return;
  }

  const replyMarkup = {
    inline_keyboard: items.slice(0, MAX_LIST_ITEMS).map((item) => [
      {
        text: itemButtonLabel(item.title, item.amount),
        callback_data: `${INGAT_CALLBACK_PREFIX}${item.id}`,
      },
    ]),
  };

  await sendTelegramMessage(chatId, chooseBillToRemind(lang), {
    reply_markup: replyMarkup,
  });
}

async function handleSiblingStatus(chatId: string, lang: BotLang) {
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
      statusTitle(lang),
      "",
      statusUnpaidCount(lang, unpaid.length),
      "",
      statusOverdueCount(lang, overdue.length),
      "",
      statusPaidCount(lang, paidThisMonth.length, totalPaid),
    ].join("\n")
  );
}

async function handleCallbackQuery(
  callbackQuery: NonNullable<TelegramUpdate["callback_query"]>
) {
  const data = callbackQuery.data ?? "";

  if (data.startsWith(LANG_CALLBACK_PREFIX)) {
    await handleLangCallback(callbackQuery, data.slice(LANG_CALLBACK_PREFIX.length));
  } else if (data === TAMBAH_PERINGATAN_CALLBACK) {
    await handleTambahPeringatanCallback(callbackQuery);
  } else if (data === LIHAT_BIL_CALLBACK) {
    await handleLihatBilCallback(callbackQuery);
  } else if (data.startsWith(BAYAR_CALLBACK_PREFIX)) {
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
    await answerCallbackBestEffort(callbackQuery.id);
  }
}

async function handleLangCallback(
  callbackQuery: NonNullable<TelegramUpdate["callback_query"]>,
  langValue: string
) {
  const lang: BotLang = langValue === "en" ? "en" : "bm";
  const chatId = callbackQuery.message
    ? String(callbackQuery.message.chat.id)
    : null;

  const supabase = createAdminClient();
  if (chatId) {
    await supabase
      .from("family_members")
      .update({ language: lang })
      .eq("telegram_chat_id", chatId);
  }

  await answerCallbackBestEffort(callbackQuery.id, languageSelected(lang));

  if (callbackQuery.message) {
    await editMessageBestEffort(
      String(callbackQuery.message.chat.id),
      callbackQuery.message.message_id,
      languageSelected(lang)
    );
  }

  if (chatId) {
    const member = await getMemberByChatId(chatId);
    if (member) {
      const isMak = isMakBotRole(member.role);
      await sendTelegramMessage(chatId, welcome(lang, isMak, member.name), {
        reply_markup: menuForRole(lang, isMak),
      });
    }
  }
}

async function handleTambahPeringatanCallback(
  callbackQuery: NonNullable<TelegramUpdate["callback_query"]>
) {
  const chatId = callbackQuery.message
    ? String(callbackQuery.message.chat.id)
    : null;
  if (!chatId) {
    await answerCallbackBestEffort(callbackQuery.id);
    return;
  }

  const member = await getMemberByChatId(chatId);
  const lang = member ? memberLanguage(member.language) : "bm";

  await answerCallbackBestEffort(callbackQuery.id);
  await startTambahPeringatan(chatId, lang);
}

async function handleLihatBilCallback(
  callbackQuery: NonNullable<TelegramUpdate["callback_query"]>
) {
  const chatId = callbackQuery.message
    ? String(callbackQuery.message.chat.id)
    : null;
  if (!chatId) {
    await answerCallbackBestEffort(callbackQuery.id);
    return;
  }

  const member = await getMemberByChatId(chatId);
  if (!member) {
    await answerCallbackBestEffort(callbackQuery.id, notRegistered("bm"));
    return;
  }

  const lang = memberLanguage(member.language);
  await answerCallbackBestEffort(callbackQuery.id);

  if (isMakBotRole(member.role)) {
    await handleMakBills(chatId, lang);
  } else {
    await handleSiblingBills(chatId, lang);
  }
}

async function handleBayarCallback(
  callbackQuery: NonNullable<TelegramUpdate["callback_query"]>,
  itemId: string
) {
  const chatId = callbackQuery.message
    ? String(callbackQuery.message.chat.id)
    : null;

  const supabase = createAdminClient();
  const member = chatId ? await getMemberByChatId(chatId) : null;
  const lang = member ? memberLanguage(member.language) : "bm";

  const { data: item } = await supabase
    .from("items")
    .select("id, title, amount, status")
    .eq("id", itemId)
    .maybeSingle();

  if (!item) {
    await answerCallbackBestEffort(callbackQuery.id, answerItemNotFound(lang));
    return;
  }

  if (item.status === "sudah_bayar") {
    await answerCallbackBestEffort(callbackQuery.id, answerAlreadyPaid(lang));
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

  await answerCallbackBestEffort(callbackQuery.id, answerBillPaid(lang));

  if (callbackQuery.message) {
    await editMessageBestEffort(
      String(callbackQuery.message.chat.id),
      callbackQuery.message.message_id,
      billPaidConfirmation(lang, item.title)
    );
  }

  await notifySiblings(
    supabase,
    chatId,
    makPaidMessage(lang, { title: item.title, amount: item.amount })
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

  const sibling = await getMemberByChatId(chatId);
  if (!sibling || isMakBotRole(sibling.role)) {
    await answerCallbackBestEffort(callbackQuery.id);
    return;
  }
  const lang = memberLanguage(sibling.language);

  const { data: item } = await supabase
    .from("items")
    .select("id, title, amount, due_date, status")
    .eq("id", itemId)
    .maybeSingle();

  if (!item) {
    await answerCallbackBestEffort(callbackQuery.id, answerItemNotFound(lang));
    return;
  }

  if (item.status === "sudah_bayar") {
    await answerCallbackBestEffort(callbackQuery.id, answerAlreadyPaid(lang));
    return;
  }

  const { data: makRows } = await supabase
    .from("family_members")
    .select("id, name, telegram_chat_id, language")
    .ilike("role", "mum")
    .not("telegram_chat_id", "is", null)
    .order("created_at", { ascending: true })
    .limit(1);

  const mak = makRows?.[0] ?? null;
  if (!mak || !mak.telegram_chat_id) {
    await answerCallbackBestEffort(
      callbackQuery.id,
      answerMakNotConnected(lang)
    );
    return;
  }

  const makLang = memberLanguage(mak.language);

  try {
    await sendTelegramMessage(
      mak.telegram_chat_id,
      makReminder3Days(makLang, {
        title: item.title,
        date: item.due_date !== null ? formatDateOnly(item.due_date, makLang) : "",
        amount: item.amount,
      })
    );
  } catch (error) {
    console.error("Send reminder to mak failed:", error);
    await answerCallbackBestEffort(callbackQuery.id, answerSendFailed(lang));
    return;
  }

  await answerCallbackBestEffort(callbackQuery.id, answerReminderSent(lang));

  if (callbackQuery.message) {
    await editMessageBestEffort(
      String(callbackQuery.message.chat.id),
      callbackQuery.message.message_id,
      reminderSentConfirmation(lang)
    );
  }

  await notifySiblings(
    supabase,
    chatId,
    (recipientLang: BotLang) =>
      siblingRemindedMessage(recipientLang, {
        name: sibling.name,
        title: item.title,
        amount: item.amount,
      })
  );
}

async function handlePaidCallback(
  callbackQuery: NonNullable<TelegramUpdate["callback_query"]>,
  itemId: string
) {
  const supabase = createAdminClient();
  const chatId = callbackQuery.message
    ? String(callbackQuery.message.chat.id)
    : null;

  const member = chatId ? await getMemberByChatId(chatId) : null;
  const lang = member ? memberLanguage(member.language) : "bm";

  const { data: item } = await supabase
    .from("items")
    .select("id, title, status")
    .eq("id", itemId)
    .maybeSingle();

  if (!item) {
    await answerCallbackBestEffort(callbackQuery.id, answerItemNotFound(lang));
    return;
  }

  if (item.status === "sudah_bayar") {
    await answerCallbackBestEffort(callbackQuery.id, answerAlreadyPaid(lang));
    return;
  }

  await supabase
    .from("items")
    .update({ status: "sudah_bayar", updated_at: new Date().toISOString() })
    .eq("id", itemId);

  const thanksText =
    lang === "bm"
      ? "Terima kasih! Sudah ditandakan sebagai sudah bayar."
      : "Thank you! Marked as paid.";
  await answerCallbackBestEffort(callbackQuery.id, thanksText);

  if (callbackQuery.message) {
    await editMessageBestEffort(
      String(callbackQuery.message.chat.id),
      callbackQuery.message.message_id,
      lang === "bm"
        ? `Terima kasih! ${item.title} sudah ditandakan sebagai sudah bayar.`
        : `Thank you! ${item.title} has been marked as paid.`
    );
  }

  const { data: members } = await supabase
    .from("family_members")
    .select("id, name, telegram_chat_id, language")
    .not("telegram_chat_id", "is", null);

  const notification = (recipientLang: BotLang) =>
    recipientLang === "bm"
      ? `Ingat-Ingat: ${item.title} sudah ditandakan sudah bayar${member ? ` oleh ${member.name}` : ""}.`
      : `Ingat-Ingat: ${item.title} has been marked as paid${member ? ` by ${member.name}` : ""}.`;

  for (const row of members ?? []) {
    if (!row.telegram_chat_id || row.telegram_chat_id === chatId) {
      continue;
    }
    try {
      await sendTelegramMessage(
        row.telegram_chat_id,
        notification(memberLanguage(row.language))
      );
    } catch (error) {
      console.error(`Notify member ${row.name} failed:`, error);
    }
  }
}

async function getMemberByChatId(chatId: string): Promise<MemberRow | null> {
  const supabase = createAdminClient();
  const { data: rows } = await supabase
    .from("family_members")
    .select("id, name, role, language")
    .eq("telegram_chat_id", chatId)
    .order("created_at", { ascending: true })
    .limit(10);

  const members = rows ?? [];
  if (members.length === 0) return null;
  return members.find((entry) => isMakBotRole(entry.role)) ?? members[0];
}

async function notifySiblings(
  supabase: ReturnType<typeof createAdminClient>,
  excludeChatId: string | null,
  message: string | ((recipientLang: BotLang) => string)
) {
  const { data: members } = await supabase
    .from("family_members")
    .select("id, name, role, telegram_chat_id, language")
    .not("telegram_chat_id", "is", null);

  for (const member of members ?? []) {
    if (!member.telegram_chat_id) continue;
    if (isMakBotRole(member.role)) continue;
    if (excludeChatId !== null && member.telegram_chat_id === excludeChatId) {
      continue;
    }

    const text =
      typeof message === "function"
        ? message(memberLanguage(member.language))
        : message;

    try {
      await sendTelegramMessage(member.telegram_chat_id, text);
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

function daysUntil(dateText: string): number {
  return differenceInCalendarDays(parseISO(dateText), new Date());
}

function formatDateOnly(dateText: string, lang: BotLang): string {
  return format(parseISO(dateText), "d MMM yyyy", {
    locale: lang === "en" ? enGB : ms,
  });
}

function formatMakItemLine(
  item: Pick<Item, "title" | "amount" | "due_date" | "status">,
  lang: BotLang
): string {
  const parts = [item.title];
  if (item.amount !== null) {
    parts.push(`RM${item.amount.toFixed(2)}`);
  }
  if (item.due_date) {
    parts.push(`${dueDateLabel(lang)} ${formatDueDate(item.due_date, lang)}`);
  }
  if (item.status === "lewat") {
    parts.push("⚠️ LEWAT!");
  }
  return `• ${parts.join(" • ")}`;
}

function formatSiblingUnpaidLine(
  item: Pick<Item, "title" | "amount" | "due_date" | "status">,
  lang: BotLang
): string {
  const amount =
    item.amount !== null ? `RM${item.amount.toFixed(2)}` : noAmountLabel(lang);
  const datePart =
    item.due_date !== null
      ? `, ${formatDateOnly(item.due_date, lang)}`
      : "";
  const days = item.due_date !== null ? daysUntil(item.due_date) : null;
  const note = days === null ? "" : dayNote(lang, days);
  return `• ${item.title} — ${amount}${datePart}${note ? ` ${note}` : ""}`;
}

function formatSiblingPaidLine(
  item: Pick<Item, "title" | "amount" | "paid_by">,
  lang: BotLang
): string {
  const amount =
    item.amount !== null ? `RM${item.amount.toFixed(2)}` : noAmountLabel(lang);
  const payer = item.paid_by !== null ? ` ${paidByLabel(lang, item.paid_by)}` : "";
  return `• ${item.title} — ${amount}${payer}`;
}

function parsePaidCallbackData(data: string): string | null {
  for (const prefix of PAID_CALLBACK_PREFIXES) {
    if (data.startsWith(prefix) && data.length > prefix.length) {
      return data.slice(prefix.length);
    }
  }
  return null;
}

function formatItemLine(
  item: Pick<Item, "title" | "amount" | "due_date" | "status">,
  lang: BotLang
): string {
  const parts = [item.title];

  if (item.amount !== null) {
    parts.push(`RM${item.amount.toFixed(2)}`);
  }

  if (item.due_date) {
    parts.push(formatDueDate(item.due_date, lang));
  }

  if (item.status === "lewat") {
    parts.push(lang === "bm" ? "LEWAT" : "OVERDUE");
  }

  return `• ${parts.join(" — ")}`;
}

function formatDueDate(dueDate: string, lang: BotLang): string {
  const date = parseISO(dueDate);
  const formatted = format(date, "d MMM yyyy", {
    locale: lang === "en" ? enGB : ms,
  });
  const daysLeft = differenceInCalendarDays(date, new Date());

  if (daysLeft === 0) {
    return `${formatted} ${dayNote(lang, 0)}`;
  }
  if (daysLeft < 0) {
    return lang === "bm"
      ? `${formatted} (lewat ${-daysLeft} hari)`
      : `${formatted} (${-daysLeft} days overdue)`;
  }
  return `${formatted} ${dayNote(lang, daysLeft)}`;
}
