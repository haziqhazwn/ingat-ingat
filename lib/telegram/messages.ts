import "server-only";

export type BotLang = "bm" | "en";

export function memberLanguage(value: string | null | undefined): BotLang {
  return value === "en" ? "en" : "bm";
}

export function isMakBotRole(role: string): boolean {
  const normalized = role.toLowerCase();
  return normalized === "mum" || normalized === "mak";
}

type MessageParams = {
  title: string;
  date?: string;
  amount?: number | null;
  name?: string;
};

function amountPart(amount?: number | null): string {
  return amount !== null && amount !== undefined
    ? ` (RM${amount.toFixed(2)})`
    : "";
}

// --- Menus ---

export function makMenu(lang: BotLang) {
  return {
    keyboard:
      lang === "bm"
        ? [["📋 Bil Saya"], ["⏰ Peringatan"], ["✅ Sudah Bayar"]]
        : [["📋 My Bills"], ["⏰ Reminders"], ["✅ Paid"]],
    resize_keyboard: true,
  };
}

export function siblingMenu(lang: BotLang) {
  return {
    keyboard:
      lang === "bm"
        ? [["📋 Bil Mak"], ["🔔 Ingatkan Mak"], ["📊 Status"]]
        : [["📋 Mak's Bills"], ["🔔 Remind Mak"], ["📊 Status"]],
    resize_keyboard: true,
  };
}

export function menuForRole(lang: BotLang, isMak: boolean) {
  return isMak ? makMenu(lang) : siblingMenu(lang);
}

// --- Generic ---

export function notRegistered(lang: BotLang): string {
  return lang === "bm"
    ? "Maaf, anda belum didaftarkan. Sila hubungi admin keluarga."
    : "Sorry, you are not registered. Please contact the family admin.";
}

export function textOnly(lang: BotLang): string {
  return lang === "bm"
    ? "Maaf, saya hanya faham mesej teks. Sila pilih dari menu di bawah."
    : "Sorry, I only understand text messages. Please choose from the menu below.";
}

export function welcome(lang: BotLang, isMak: boolean, name: string): string {
  return lang === "bm"
    ? isMak
      ? `Salam Mak! 👋\n\nSila pilih dari menu di bawah ya.`
      : `Salam ${name}! 👋\n\nSila pilih dari menu di bawah.`
    : isMak
      ? `Hello Mak! 👋\n\nPlease choose from the menu below.`
      : `Hello ${name}! 👋\n\nPlease choose from the menu below.`;
}

export function connected(lang: BotLang, name: string): string {
  return lang === "bm"
    ? `Terima kasih, ${name}! Anda sudah disambungkan ke Ingat-Ingat. 🎉`
    : `Thank you, ${name}! You are now connected to Ingat-Ingat. 🎉`;
}

export function selectLanguagePrompt(): string {
  return "Sila pilih bahasa / Please select language:";
}

export function languageKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: "🇲🇾 Bahasa Melayu", callback_data: "lang_bm" },
        { text: "🇬🇧 English", callback_data: "lang_en" },
      ],
    ],
  };
}

export function languageSelected(lang: BotLang): string {
  return lang === "bm"
    ? "Bahasa disimpan: Bahasa Melayu 🇲🇾"
    : "Language saved: English 🇬🇧";
}

export function invalidCode(lang: BotLang): string {
  return lang === "bm"
    ? "Kod tidak sah. Sila minta kod baru dari aplikasi."
    : "Invalid code. Please get a new code from the app.";
}

export function startWithoutCode(lang: BotLang): string {
  return lang === "bm"
    ? "Sila buka aplikasi Ingat-Ingat dan guna pautan sambungan untuk mendapatkan kod anda."
    : "Please open the Ingat-Ingat app and use the connection link to get your code.";
}

export function stopMessage(lang: BotLang): string {
  return lang === "bm"
    ? "Sambungan Telegram anda ke Ingat-Ingat telah diputuskan. Jumpa lagi!"
    : "Your Telegram connection to Ingat-Ingat has been disconnected. See you again!";
}

// --- Mak bill list ---

export function unpaidBillsHeader(lang: BotLang): string {
  return lang === "bm" ? "📋 Bil yang belum bayar:" : "📋 Unpaid bills:";
}

export function nothingToWorry(lang: BotLang): string {
  return lang === "bm"
    ? "Tiada apa yang perlu dibimbangkan minggu ini 😊"
    : "Nothing to worry about this week 😊";
}

export function weeklyRemindersHeader(lang: BotLang): string {
  return lang === "bm"
    ? "⏰ Peringatan minggu ini:"
    : "⏰ This week's reminders:";
}

export function noUnpaidBills(lang: BotLang): string {
  return lang === "bm"
    ? "Alhamdulillah, tiada bil yang belum bayar!"
    : "Alhamdulillah, no unpaid bills!";
}

export function chooseBillToPay(lang: BotLang): string {
  return lang === "bm"
    ? "Pilih bil yang sudah bayar:"
    : "Select bill that has been paid:";
}

export function chooseBillToRemind(lang: BotLang): string {
  return lang === "bm"
    ? "Pilih bil untuk ingatkan Mak:"
    : "Select bill to remind Mak:";
}

// --- Callback answers ---

export function answerBillPaid(lang: BotLang): string {
  return lang === "bm" ? "Alhamdulillah! ✅" : "Alhamdulillah! ✅";
}

export function answerItemNotFound(lang: BotLang): string {
  return lang === "bm" ? "Item ini tidak dijumpai." : "Item not found.";
}

export function answerAlreadyPaid(lang: BotLang): string {
  return lang === "bm"
    ? "Item ini sudah ditanda dibayar sebelum ini."
    : "This item was already marked as paid.";
}

export function answerMakNotConnected(lang: BotLang): string {
  return lang === "bm"
    ? "Mak belum sambungkan Telegram."
    : "Mak has not connected Telegram.";
}

export function answerSendFailed(lang: BotLang): string {
  return lang === "bm"
    ? "Tidak dapat hantar ke Telegram Mak. Sila cuba lagi."
    : "Could not send to Mak's Telegram. Please try again.";
}

export function answerReminderSent(lang: BotLang): string {
  return lang === "bm" ? "Peringatan dihantar ✅" : "Reminder sent ✅";
}

// --- Notifications ---

export function billPaidConfirmation(lang: BotLang, title: string): string {
  return lang === "bm"
    ? `Alhamdulillah! ${title} sudah ditandai sebagai sudah bayar ✅`
    : `Alhamdulillah! ${title} has been marked as paid ✅`;
}

export function reminderSentConfirmation(lang: BotLang): string {
  return lang === "bm"
    ? "Peringatan telah dihantar kepada Mak ✅"
    : "Reminder has been sent to Mak ✅";
}

export function makPaidMessage(lang: BotLang, { title, amount }: MessageParams): string {
  return lang === "bm"
    ? `Mak sudah bayar ${title}${amountPart(amount)}. Terima kasih Mak! ❤️`
    : `Mak has paid ${title}${amountPart(amount)}. Thank you Mak! ❤️`;
}

export function siblingPaidMessage(
  lang: BotLang,
  { name, title, amount }: MessageParams
): string {
  return lang === "bm"
    ? `${name} sudah bayar ${title}${amountPart(amount)} untuk Mak.`
    : `${name} has paid ${title}${amountPart(amount)} for Mak.`;
}

export function siblingRemindedMessage(
  lang: BotLang,
  { name, title, amount }: MessageParams
): string {
  return lang === "bm"
    ? `${name} sudah ingatkan Mak tentang ${title}${amountPart(amount)}.`
    : `${name} has reminded Mak about ${title}${amountPart(amount)}.`;
}

export function makReminder3Days(
  lang: BotLang,
  { title, date, amount }: MessageParams
): string {
  return lang === "bm"
    ? `Mak, ${title} perlu dibayar sebelum ${date}${amountPart(amount)}. Jangan lupa ya Mak! ❤️`
    : `Mak, ${title} is due on ${date}${amountPart(amount)}. Don't forget, Mak! ❤️`;
}

export function makReminderDueToday(
  lang: BotLang,
  { title, amount }: MessageParams
): string {
  return lang === "bm"
    ? `Mak, hari ini tarikh akhir untuk ${title}${amountPart(amount)}. Sila bayar hari ini!`
    : `Mak, today is the due date for ${title}${amountPart(amount)}. Please pay today!`;
}

export function makReminderOverdue(
  lang: BotLang,
  { title, amount }: MessageParams
): string {
  return lang === "bm"
    ? `Mak, ${title} sudah lepas tarikh akhir${amountPart(amount)}. Sila bayar segera ya Mak.`
    : `Mak, ${title} is overdue${amountPart(amount)}. Please pay as soon as possible.`;
}

export function siblingReminder(
  lang: BotLang,
  { title, date, amount }: MessageParams
): string {
  return lang === "bm"
    ? `Peringatan: ${title} Mak akan tamat pada ${date}${amountPart(amount)}.`
    : `Reminder: Mak's ${title} is due on ${date}${amountPart(amount)}.`;
}

export function siblingOverdueEscalation(
  lang: BotLang,
  { title, date }: MessageParams
): string {
  return lang === "bm"
    ? `⚠️ ${title} Mak sudah lewat! Tarikh akhir: ${date}. Sila hubungi Mak.`
    : `⚠️ Mak's ${title} is overdue! Due date was: ${date}. Please contact Mak.`;
}

export function siblingPaidForMak(
  lang: BotLang,
  { name, title, amount }: MessageParams
): string {
  return lang === "bm"
    ? `Mak, ${name} sudah bayar ${title}${amountPart(amount)}. Doakan ${name} murah rezeki ya mak! Sayanggg Mak ❤️`
    : `Mak, ${name} has paid ${title}${amountPart(amount)}. May ${name} be blessed with abundance! Love you Mak ❤️`;
}

// --- Sibling bills list ---

export function makBillsTitle(lang: BotLang): string {
  return lang === "bm" ? "📋 Bil Mak" : "📋 Mak's Bills";
}

export function unpaidHeader(lang: BotLang): string {
  return lang === "bm" ? "🔴 Belum bayar:" : "🔴 Unpaid:";
}

export function paidHeader(lang: BotLang): string {
  return lang === "bm" ? "✅ Sudah bayar:" : "✅ Paid:";
}

export function statusTitle(lang: BotLang): string {
  return lang === "bm" ? "📊 Status Bil Mak" : "📊 Mak's Bill Status";
}

export function statusUnpaidCount(lang: BotLang, count: number): string {
  return lang === "bm" ? `🔴 Belum bayar: ${count} bil` : `🔴 Unpaid: ${count} bills`;
}

export function statusOverdueCount(lang: BotLang, count: number): string {
  return lang === "bm" ? `⚠️ Lewat: ${count} bil` : `⚠️ Overdue: ${count} bills`;
}

export function statusPaidCount(lang: BotLang, count: number, total: number): string {
  return lang === "bm"
    ? `✅ Sudah bayar bulan ini: ${count} bil (Jumlah: RM${total.toFixed(2)})`
    : `✅ Paid this month: ${count} bills (Total: RM${total.toFixed(2)})`;
}

export function allPaidMessage(lang: BotLang): string {
  return lang === "bm" ? "Semua sudah dibayar! 🎉" : "All paid! 🎉";
}

export function noItemsMessage(lang: BotLang): string {
  return lang === "bm"
    ? "Tiada bil lagi. Sila tambah dari aplikasi Ingat-Ingat ya."
    : "No bills yet. Please add them from the Ingat-Ingat app.";
}

// --- Personal (non-bill) reminders ---

export function makPersonalReminder7Days(
  lang: BotLang,
  { title, date }: MessageParams
): string {
  return lang === "bm"
    ? `Salam Mak, ingat ya: ${title} pada ${date}. Masih ada 7 hari.`
    : `Hello Mak, remember: ${title} on ${date}. 7 days to go.`;
}

export function makPersonalReminder3Days(
  lang: BotLang,
  { title, date }: MessageParams
): string {
  return lang === "bm"
    ? `Salam Mak, ingat ya: ${title} pada ${date}. Tinggal 3 hari lagi.`
    : `Hello Mak, remember: ${title} on ${date}. Only 3 days left.`;
}

export function makPersonalReminder1Day(
  lang: BotLang,
  { title, date }: MessageParams
): string {
  return lang === "bm"
    ? `Salam Mak, esok: ${title} pada ${date}. Jangan lupa!`
    : `Hello Mak, tomorrow: ${title} on ${date}. Don't forget!`;
}

export function makPersonalReminderToday(
  lang: BotLang,
  { title }: MessageParams
): string {
  return lang === "bm"
    ? `Salam Mak, hari ini: ${title}! 🎉`
    : `Hello Mak, today: ${title}! 🎉`;
}

export function siblingPersonalReminder7Days(
  lang: BotLang,
  { title, date }: MessageParams
): string {
  return lang === "bm"
    ? `Peringatan: ${title} untuk Mak pada ${date} (7 hari lagi)`
    : `Reminder: ${title} for Mak on ${date} (7 days left)`;
}

export function siblingPersonalReminder3Days(
  lang: BotLang,
  { title, date }: MessageParams
): string {
  return lang === "bm"
    ? `Peringatan: ${title} untuk Mak pada ${date} (3 hari lagi)`
    : `Reminder: ${title} for Mak on ${date} (3 days left)`;
}

export function siblingPersonalReminder1Day(
  lang: BotLang,
  { title }: MessageParams
): string {
  return lang === "bm"
    ? `Peringatan: ${title} untuk Mak esok!`
    : `Reminder: ${title} for Mak tomorrow!`;
}

export function siblingPersonalReminderToday(
  lang: BotLang,
  { title }: MessageParams
): string {
  return lang === "bm"
    ? `Hari ini: ${title} untuk Mak! 🎉`
    : `Today: ${title} for Mak! 🎉`;
}

export function personalReminderFromSibling(
  lang: BotLang,
  { name, title, date }: MessageParams
): string {
  return lang === "bm"
    ? `Peringatan dari ${name}: ${title} pada ${date}. Jangan lupa ya Mak! ❤️`
    : `A reminder from ${name}: ${title} on ${date}. Don't forget, Mak! ❤️`;
}

// --- Bot personal reminder flow ---

export function reminderListHeader(lang: BotLang): string {
  return lang === "bm" ? "⏰ Peringatan:" : "⏰ Reminders:";
}

export function noActiveReminders(lang: BotLang): string {
  return lang === "bm"
    ? "Tiada peringatan aktif. Tekan /tambah_peringatan untuk tambah."
    : "No active reminders. Tap /tambah_peringatan to add one.";
}

export function addReminderPrompt(lang: BotLang): string {
  return lang === "bm"
    ? "Sila taip peringatan anda. Contoh: 'Hari Jadi Ajiq 25 Disember'"
    : "Please type your reminder. Example: 'Ajiq's birthday 25 December'";
}

export function reminderAdded(
  lang: BotLang,
  { title, date }: MessageParams
): string {
  return lang === "bm"
    ? `Peringatan ditambah: ${title} pada ${date}. ✓`
    : `Reminder added: ${title} on ${date}. ✓`;
}

export function reminderParseFailed(lang: BotLang): string {
  return lang === "bm"
    ? "Maaf, saya tidak faham. Sila taip seperti contoh: 'Hari Jadi Ajiq 25 Disember'"
    : "Sorry, I didn't understand. Please type like the example: 'Ajiq's birthday 25 December'";
}

export function addNewReminderButton(lang: BotLang): string {
  return lang === "bm" ? "➕ Tambah baru" : "➕ Add new";
}

export function viewBillsButton(lang: BotLang): string {
  return lang === "bm" ? "📋 Lihat bil" : "📋 View bills";
}

// --- List formatting helpers ---

export function dayNote(lang: BotLang, days: number): string {
  if (days < 0) {
    return lang === "bm" ? "(LEWAT!)" : "(OVERDUE!)";
  }
  if (days === 0) {
    return lang === "bm" ? "(hari ini)" : "(today)";
  }
  return lang === "bm" ? `(${days} hari lagi)` : `(${days} days left)`;
}

export function dueDateLabel(lang: BotLang): string {
  return lang === "bm" ? "Tarikh akhir:" : "Due date:";
}

export function paidByLabel(lang: BotLang, name: string): string {
  return lang === "bm" ? `(dibayar oleh ${name})` : `(paid by ${name})`;
}

export function noAmountLabel(lang: BotLang): string {
  return lang === "bm" ? "tiada jumlah" : "no amount";
}

export function moreItems(lang: BotLang, count: number): string {
  return lang === "bm" ? `… dan ${count} lagi` : `… and ${count} more`;
}

export function itemButtonLabel(title: string, amount?: number | null): string {
  const amountText =
    amount !== null && amount !== undefined ? ` - RM${amount}` : "";
  return `${title.slice(0, 40)}${amountText}`;
}
