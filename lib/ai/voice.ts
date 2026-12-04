import { extractJsonObject } from "@/lib/ai/extract-json";
import { isItemCategory } from "@/lib/items";
import type { ItemCategory } from "@/lib/supabase/types";

export type VoiceItemDraft = {
  title: string | null;
  category: ItemCategory;
  amount: number | null;
  recurrence: string | null;
  due_date: string | null;
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function parseVoiceDraft(content: string): VoiceItemDraft | null {
  const data = extractJsonObject(content);
  if (!data) return null;

  return {
    title:
      typeof data.title === "string" && data.title.trim() !== ""
        ? data.title.trim()
        : null,
    category:
      typeof data.category === "string" && isItemCategory(data.category)
        ? data.category
        : "lain-lain",
    amount: parseAmount(data.amount),
    recurrence:
      typeof data.recurrence === "string" && data.recurrence.trim() !== ""
        ? data.recurrence.trim()
        : null,
    due_date:
      typeof data.due_date === "string" && DATE_PATTERN.test(data.due_date)
        ? data.due_date
        : null,
  };
}

function parseAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.]/g, "");
    if (cleaned === "") return null;
    const num = Number(cleaned);
    if (Number.isFinite(num)) return num;
  }
  return null;
}
