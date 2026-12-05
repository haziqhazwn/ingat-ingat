import "server-only";

import type {
  Database,
  ReminderStatus,
} from "@/lib/supabase/types";

export const REMINDER_STATUSES = [
  "aktif",
  "selesai",
  "terlepas",
] as const;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type ReminderUpdateFields = {
  title?: string;
  reminder_date?: string;
  status?: ReminderStatus;
};

export type ParseReminderResult = {
  updates?: ReminderUpdateFields;
  error?: string;
};

export function isReminderStatus(value: string): value is ReminderStatus {
  return (REMINDER_STATUSES as readonly string[]).includes(value);
}

export function parseReminderUpdates(body: unknown): ParseReminderResult {
  if (typeof body !== "object" || body === null) {
    return { error: "Body tidak sah." };
  }
  const raw = body as Record<string, unknown>;
  const updates: ReminderUpdateFields = {};

  if (raw.title !== undefined) {
    if (typeof raw.title !== "string" || raw.title.trim() === "") {
      return { error: "Tajuk diperlukan." };
    }
    updates.title = raw.title.trim();
  }

  if (raw.reminder_date !== undefined) {
    if (
      typeof raw.reminder_date !== "string" ||
      !isDateString(raw.reminder_date)
    ) {
      return { error: "Tarikh tidak sah. Guna format YYYY-MM-DD." };
    }
    updates.reminder_date = raw.reminder_date;
  }

  if (raw.status !== undefined) {
    if (typeof raw.status !== "string" || !isReminderStatus(raw.status)) {
      return { error: "Status tidak sah." };
    }
    updates.status = raw.status;
  }

  if (Object.keys(updates).length === 0) {
    return { error: "Tiada medan yang sah diberikan." };
  }

  return { updates };
}

export type ReminderInsert = Database["public"]["Tables"]["reminders"]["Insert"];

function isDateString(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  return !Number.isNaN(new Date(`${value}T00:00:00`).getTime());
}
