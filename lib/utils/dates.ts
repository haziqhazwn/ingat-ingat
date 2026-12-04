import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { enGB, ms } from "date-fns/locale";
import type { Language } from "@/lib/i18n";

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toDate(value: string): Date {
  if (DATE_ONLY_PATTERN.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  }
  return parseISO(value);
}

export function daysUntil(date: string): number {
  return differenceInCalendarDays(toDate(date), new Date());
}

export function isOverdue(dueDate: string): boolean {
  return daysUntil(dueDate) < 0;
}

export function formatMalayDate(date: string, lang: Language = "bm"): string {
  return format(toDate(date), "d MMMM yyyy", {
    locale: lang === "en" ? enGB : ms,
  });
}

export function formatMalayDateShort(
  date: string,
  lang: Language = "bm"
): string {
  return format(toDate(date), "d MMM yyyy", {
    locale: lang === "en" ? enGB : ms,
  });
}
