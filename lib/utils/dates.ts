import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { ms } from "date-fns/locale";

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

export function formatMalayDate(date: string): string {
  return format(toDate(date), "d MMMM yyyy", { locale: ms });
}
