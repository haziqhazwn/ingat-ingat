import "server-only";

import { format, parseISO } from "date-fns";
import { enGB, ms } from "date-fns/locale";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendTelegramMessage } from "@/lib/telegram/bot";
import {
  isMakBotRole,
  makPersonalReminder1Day,
  makPersonalReminder3Days,
  makPersonalReminder7Days,
  makPersonalReminderToday,
  makReminder3Days,
  makReminderDueToday,
  makReminderOverdue,
  memberLanguage,
  siblingOverdueEscalation,
  siblingPersonalReminder1Day,
  siblingPersonalReminder3Days,
  siblingPersonalReminder7Days,
  siblingPersonalReminderToday,
  siblingReminder,
  type BotLang,
} from "@/lib/telegram/messages";
import { daysUntil } from "@/lib/utils/dates";
import type { Reminder } from "@/lib/supabase/types";

export type ReminderRunSummary = {
  itemsChecked: number;
  itemsMarkedLewat: number;
  mumRemindersSent: number;
  familyRemindersSent: number;
  skippedDuplicates: number;
  personalRemindersChecked: number;
  personalRemindersSent: number;
  personalMarkedTerlepas: number;
  personalSkippedDuplicates: number;
  errors: string[];
};

const PAID_CALLBACK_PREFIX = "paid_";

type PersonalReminderType =
  | "7_hari_sebelum"
  | "3_hari_sebelum"
  | "1_hari_sebelum"
  | "hari_ini";

function personalReminderType(days: number): PersonalReminderType | null {
  switch (days) {
    case 7:
      return "7_hari_sebelum";
    case 3:
      return "3_hari_sebelum";
    case 1:
      return "1_hari_sebelum";
    case 0:
      return "hari_ini";
    default:
      return null;
  }
}

export async function checkAndSendReminders(): Promise<ReminderRunSummary> {
  const supabase = createAdminClient();
  const summary: ReminderRunSummary = {
    itemsChecked: 0,
    itemsMarkedLewat: 0,
    mumRemindersSent: 0,
    familyRemindersSent: 0,
    skippedDuplicates: 0,
    personalRemindersChecked: 0,
    personalRemindersSent: 0,
    personalMarkedTerlepas: 0,
    personalSkippedDuplicates: 0,
    errors: [],
  };

  const { data: items, error: itemsError } = await supabase
    .from("items")
    .select("id, title, amount, due_date, status")
    .eq("status", "belum_bayar")
    .not("due_date", "is", null);

  if (itemsError) {
    throw new Error(`Gagal membaca item: ${itemsError.message}`);
  }
  summary.itemsChecked = items?.length ?? 0;

  const { data: members, error: membersError } = await supabase
    .from("family_members")
    .select("id, name, role, telegram_chat_id, language");

  if (membersError) {
    throw new Error(`Gagal membaca ahli keluarga: ${membersError.message}`);
  }

  const allMembers = members ?? [];
  const mum =
    allMembers.find(
      (member) =>
        isMakBotRole(member.role) && member.telegram_chat_id !== null
    ) ?? null;
  const familyMembers = allMembers.filter(
    (member) =>
      member.telegram_chat_id !== null && member.id !== mum?.id
  );

  for (const item of items ?? []) {
    const dueDate = item.due_date as string;
    const days = daysUntil(dueDate);

    let reminderType: "3_hari_sebelum" | "hari_ini" | "lewat" | null = null;

    if (days === 3) {
      reminderType = "3_hari_sebelum";
    } else if (days === 0) {
      reminderType = "hari_ini";
    } else if (days < 0) {
      const { error: updateError } = await supabase
        .from("items")
        .update({ status: "lewat", updated_at: new Date().toISOString() })
        .eq("id", item.id);
      if (updateError) {
        summary.errors.push(
          `Gagal menanda "${item.title}" sebagai lewat: ${updateError.message}`
        );
        continue;
      }
      summary.itemsMarkedLewat++;
      reminderType = "lewat";
    }

    if (reminderType === null) continue;

    const { data: alreadySent } = await supabase
      .from("reminders_sent")
      .select("id")
      .eq("item_id", item.id)
      .eq("reminder_type", reminderType)
      .limit(1);

    if (alreadySent && alreadySent.length > 0) {
      summary.skippedDuplicates++;
      continue;
    }

    const makLang = mum ? memberLanguage(mum.language) : "bm";
    const dateText = formatBotDate(dueDate, makLang);

    if (mum && mum.telegram_chat_id) {
      const makText =
        reminderType === "3_hari_sebelum"
          ? makReminder3Days(makLang, {
              title: item.title,
              date: dateText,
              amount: item.amount,
            })
          : reminderType === "hari_ini"
            ? makReminderDueToday(makLang, {
                title: item.title,
                amount: item.amount,
              })
            : makReminderOverdue(makLang, {
                title: item.title,
                amount: item.amount,
              });

      const paidButtonText = makLang === "bm" ? "✅ Sudah bayar" : "✅ Paid";
      try {
        await sendTelegramMessage(mum.telegram_chat_id, makText, {
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: paidButtonText,
                  callback_data: `${PAID_CALLBACK_PREFIX}${item.id}`,
                },
              ],
            ],
          },
        });
        await supabase.from("reminders_sent").insert({
          item_id: item.id,
          member_id: mum.id,
          reminder_type: reminderType,
        });
        summary.mumRemindersSent++;
      } catch (error) {
        summary.errors.push(
          `Gagal hantar peringatan ke ${mum.name}: ${(error as Error).message}`
        );
      }
    }

    for (const member of familyMembers) {
      if (!member.telegram_chat_id) continue;
      const memberLang = memberLanguage(member.language);
      const familyText =
        reminderType === "lewat"
          ? siblingOverdueEscalation(memberLang, {
              title: item.title,
              date: formatBotDate(dueDate, memberLang),
            })
          : siblingReminder(memberLang, {
              title: item.title,
              date: formatBotDate(dueDate, memberLang),
              amount: item.amount,
            });
      try {
        await sendTelegramMessage(member.telegram_chat_id, familyText);
        await supabase.from("reminders_sent").insert({
          item_id: item.id,
          member_id: member.id,
          reminder_type: reminderType,
        });
        summary.familyRemindersSent++;
      } catch (error) {
        summary.errors.push(
          `Gagal hantar peringatan ke ${member.name}: ${(error as Error).message}`
        );
      }
    }
  }

  await checkPersonalReminders(supabase, summary, mum, familyMembers);

  return summary;
}

type NotifiableMember = {
  id: string;
  name: string;
  role: string;
  telegram_chat_id: string | null;
  language: string | null;
};

async function checkPersonalReminders(
  supabase: ReturnType<typeof createAdminClient>,
  summary: ReminderRunSummary,
  mum: NotifiableMember | null,
  familyMembers: NotifiableMember[]
): Promise<void> {
  const { data: reminders, error: remindersError } = await supabase
    .from("reminders")
    .select("id, title, reminder_date, status")
    .eq("status", "aktif");

  if (remindersError) {
    throw new Error(
      `Gagal membaca peringatan peribadi: ${remindersError.message}`
    );
  }

  summary.personalRemindersChecked = reminders?.length ?? 0;

  for (const reminder of (reminders ?? []) as Reminder[]) {
    const days = daysUntil(reminder.reminder_date);

    if (days < 0) {
      const { error: updateError } = await supabase
        .from("reminders")
        .update({ status: "terlepas" })
        .eq("id", reminder.id);
      if (updateError) {
        summary.errors.push(
          `Gagal menanda "${reminder.title}" sebagai terlepas: ${updateError.message}`
        );
        continue;
      }
      summary.personalMarkedTerlepas++;
      continue;
    }

    const reminderType = personalReminderType(days);
    if (reminderType === null) continue;

    const { data: alreadySent, error: sentError } = await supabase
      .from("reminder_notifications")
      .select("member_id")
      .eq("reminder_id", reminder.id)
      .eq("notification_type", reminderType);

    if (sentError) {
      summary.errors.push(
        `Gagal semak notifikasi "${reminder.title}": ${sentError.message}`
      );
      continue;
    }

    const notifiedMemberIds = new Set(
      (alreadySent ?? [])
        .map((row) => row.member_id)
        .filter((memberId): memberId is string => memberId !== null)
    );

    const recipients = [mum, ...familyMembers].filter(
      (member): member is NonNullable<typeof member> =>
        member !== null &&
        member.telegram_chat_id !== null &&
        !notifiedMemberIds.has(member.id)
    );

    if (recipients.length === 0) {
      summary.personalSkippedDuplicates++;
      continue;
    }

    for (const member of recipients) {
      if (!member.telegram_chat_id) continue;
      const memberLang = memberLanguage(member.language);
      const memberDateText = formatBotDate(
        reminder.reminder_date,
        memberLang
      );
      const isMak = isMakBotRole(member.role);
      const message = isMak
        ? reminderType === "7_hari_sebelum"
          ? makPersonalReminder7Days(memberLang, {
              title: reminder.title,
              date: memberDateText,
            })
          : reminderType === "3_hari_sebelum"
            ? makPersonalReminder3Days(memberLang, {
                title: reminder.title,
                date: memberDateText,
              })
            : reminderType === "1_hari_sebelum"
              ? makPersonalReminder1Day(memberLang, {
                  title: reminder.title,
                  date: memberDateText,
                })
              : makPersonalReminderToday(memberLang, {
                  title: reminder.title,
                })
        : reminderType === "7_hari_sebelum"
          ? siblingPersonalReminder7Days(memberLang, {
              title: reminder.title,
              date: memberDateText,
            })
          : reminderType === "3_hari_sebelum"
            ? siblingPersonalReminder3Days(memberLang, {
                title: reminder.title,
                date: memberDateText,
              })
            : reminderType === "1_hari_sebelum"
              ? siblingPersonalReminder1Day(memberLang, {
                  title: reminder.title,
                })
              : siblingPersonalReminderToday(memberLang, {
                  title: reminder.title,
                });

      try {
        await sendTelegramMessage(member.telegram_chat_id, message);
        await supabase.from("reminder_notifications").insert({
          reminder_id: reminder.id,
          member_id: member.id,
          notification_type: reminderType,
        });
        summary.personalRemindersSent++;
      } catch (error) {
        summary.errors.push(
          `Gagal hantar peringatan peribadi "${reminder.title}" ke ${member.name}: ${(error as Error).message}`
        );
      }
    }
  }
}

function formatBotDate(dateText: string, lang: BotLang): string {
  try {
    return format(parseISO(dateText), "d MMM yyyy", {
      locale: lang === "en" ? enGB : ms,
    });
  } catch {
    return dateText;
  }
}
