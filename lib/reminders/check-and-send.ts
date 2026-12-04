import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { sendTelegramMessage } from "@/lib/telegram/bot";
import { daysUntil, formatMalayDate } from "@/lib/utils/dates";

export type ReminderRunSummary = {
  itemsChecked: number;
  itemsMarkedLewat: number;
  mumRemindersSent: number;
  familyRemindersSent: number;
  skippedDuplicates: number;
  errors: string[];
};

const PAID_CALLBACK_PREFIX = "paid_";

export async function checkAndSendReminders(): Promise<ReminderRunSummary> {
  const supabase = createAdminClient();
  const summary: ReminderRunSummary = {
    itemsChecked: 0,
    itemsMarkedLewat: 0,
    mumRemindersSent: 0,
    familyRemindersSent: 0,
    skippedDuplicates: 0,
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
    .select("id, name, role, telegram_chat_id");

  if (membersError) {
    throw new Error(`Gagal membaca ahli keluarga: ${membersError.message}`);
  }

  const allMembers = members ?? [];
  const mum =
    allMembers.find(
      (member) =>
        member.role.toLowerCase() === "mum" &&
        member.telegram_chat_id !== null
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

    const amountText =
      item.amount !== null ? `RM${item.amount.toFixed(2)}` : "tiada jumlah";
    const dateText = formatMalayDate(dueDate);

    if (mum && mum.telegram_chat_id) {
      const mumText = `Salam ${mum.name}, ingat ya: ${item.title}, ${amountText}, perlu bayar sebelum ${dateText}. Klik di bawah jika sudah bayar.`;
      try {
        await sendTelegramMessage(mum.telegram_chat_id, mumText, {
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

    const statusText =
      reminderType === "lewat"
        ? "LEPAT!"
        : reminderType === "hari_ini"
          ? "hari ini"
          : "3 hari lagi";
    const familyText = `Ingat-Ingat: ${mum?.name ?? "Mak"} ada ${item.title} ${amountText} tamat ${dateText}. Status: ${statusText}`;

    for (const member of familyMembers) {
      if (!member.telegram_chat_id) continue;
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

  return summary;
}
