import { extractJsonObject } from "@/lib/ai/extract-json";

export type ReminderVoiceDraft = {
  title: string | null;
  date: string | null;
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function parseReminderVoiceDraft(content: string): ReminderVoiceDraft | null {
  const data = extractJsonObject(content);
  if (!data) return null;

  return {
    title:
      typeof data.title === "string" && data.title.trim() !== ""
        ? data.title.trim()
        : null,
    date:
      typeof data.date === "string" && DATE_PATTERN.test(data.date)
        ? data.date
        : null,
  };
}
