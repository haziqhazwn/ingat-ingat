import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isItemCategory } from "@/lib/items";
import type {
  Database,
  ItemCategory,
  ItemConfidence,
  ItemStatus,
  Json,
} from "@/lib/supabase/types";

export const ITEM_STATUSES = [
  "belum_bayar",
  "sudah_bayar",
  "lewat",
] as const;

export const ITEM_CONFIDENCES = ["tinggi", "sederhana", "rendah"] as const;

export type ItemUpdateFields = {
  title?: string;
  category?: ItemCategory;
  amount?: number | null;
  due_date?: string | null;
  recurrence?: string | null;
  status?: ItemStatus;
  source_image_url?: string | null;
  ai_explanation?: Json | null;
  confidence?: ItemConfidence | null;
};

export type ParseItemResult = {
  updates?: ItemUpdateFields;
  error?: string;
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DATA_URL_PATTERN = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/;

export function isItemStatus(value: string): value is ItemStatus {
  return (ITEM_STATUSES as readonly string[]).includes(value);
}

export function parseItemUpdates(body: unknown): ParseItemResult {
  if (typeof body !== "object" || body === null) {
    return { error: "Body tidak sah." };
  }
  const raw = body as Record<string, unknown>;
  const updates: ItemUpdateFields = {};

  if (raw.title !== undefined) {
    if (typeof raw.title !== "string" || raw.title.trim() === "") {
      return { error: "Tajuk diperlukan." };
    }
    updates.title = raw.title.trim();
  }

  if (raw.category !== undefined) {
    if (typeof raw.category !== "string" || !isItemCategory(raw.category)) {
      return { error: "Kategori tidak sah." };
    }
    updates.category = raw.category;
  }

  if (raw.amount !== undefined) {
    if (raw.amount === null) {
      updates.amount = null;
    } else if (
      typeof raw.amount === "number" &&
      Number.isFinite(raw.amount)
    ) {
      updates.amount = raw.amount;
    } else if (
      typeof raw.amount === "string" &&
      raw.amount.trim() !== "" &&
      Number.isFinite(Number(raw.amount))
    ) {
      updates.amount = Number(raw.amount);
    } else {
      return { error: "Jumlah tidak sah." };
    }
  }

  if (raw.due_date !== undefined) {
    if (
      raw.due_date === null ||
      (typeof raw.due_date === "string" && isDateString(raw.due_date))
    ) {
      updates.due_date = raw.due_date as string | null;
    } else {
      return { error: "Tarikh tidak sah. Guna format YYYY-MM-DD." };
    }
  }

  if (raw.recurrence !== undefined) {
    if (raw.recurrence === null) {
      updates.recurrence = null;
    } else if (typeof raw.recurrence === "string") {
      updates.recurrence = raw.recurrence.trim() || null;
    } else {
      return { error: "Kitaran tidak sah." };
    }
  }

  if (raw.status !== undefined) {
    if (typeof raw.status !== "string" || !isItemStatus(raw.status)) {
      return { error: "Status tidak sah." };
    }
    updates.status = raw.status;
  }

  if (raw.source_image_url !== undefined) {
    if (raw.source_image_url === null) {
      updates.source_image_url = null;
    } else if (typeof raw.source_image_url === "string") {
      updates.source_image_url = raw.source_image_url.trim() || null;
    } else {
      return { error: "URL gambar tidak sah." };
    }
  }

  if (raw.ai_explanation !== undefined) {
    if (raw.ai_explanation === null || typeof raw.ai_explanation === "object") {
      updates.ai_explanation = raw.ai_explanation as Json | null;
    } else {
      return { error: "Penjelasan AI tidak sah." };
    }
  }

  if (raw.confidence !== undefined) {
    if (raw.confidence === null) {
      updates.confidence = null;
    } else if (
      typeof raw.confidence === "string" &&
      (ITEM_CONFIDENCES as readonly string[]).includes(raw.confidence)
    ) {
      updates.confidence = raw.confidence as ItemConfidence;
    } else {
      return { error: "Keyakinan tidak sah." };
    }
  }

  if (Object.keys(updates).length === 0) {
    return { error: "Tiada medan yang sah diberikan." };
  }

  return { updates };
}

export async function uploadLetterPhoto(
  supabase: SupabaseClient<Database>,
  dataUrl: string
): Promise<string> {
  const match = dataUrl.match(DATA_URL_PATTERN);
  if (!match) {
    throw new Error("Format gambar tidak sah.");
  }

  const contentType = match[1];
  const bytes = Buffer.from(match[2], "base64");
  const extension =
    contentType === "image/png"
      ? "png"
      : contentType === "image/webp"
        ? "webp"
        : "jpg";
  const path = `${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage
    .from("letters")
    .upload(path, bytes, { contentType });

  if (error) {
    throw new Error(`Muat naik gambar gagal: ${error.message}`);
  }

  return path;
}

function isDateString(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  return !Number.isNaN(new Date(`${value}T00:00:00`).getTime());
}
