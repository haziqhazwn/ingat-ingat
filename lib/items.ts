import type { Language } from "@/lib/i18n";
import type { ItemCategory } from "@/lib/supabase/types";

export const ITEM_CATEGORIES = [
  "bil_utiliti",
  "rumah",
  "kereta",
  "duit_kutu",
  "derma",
  "lain-lain",
] as const satisfies readonly ItemCategory[];

export const CATEGORY_LABELS: Record<ItemCategory, Record<Language, string>> = {
  bil_utiliti: { bm: "Bil Utiliti", en: "Utilities" },
  rumah: { bm: "Rumah", en: "House" },
  kereta: { bm: "Kereta", en: "Car" },
  duit_kutu: { bm: "Duit Kutu", en: "Money Pool" },
  derma: { bm: "Derma", en: "Donation" },
  "lain-lain": { bm: "Lain-lain", en: "Others" },
};

export function categoryLabel(
  category: ItemCategory,
  lang: Language
): string {
  return CATEGORY_LABELS[category][lang];
}

export function isItemCategory(value: string): value is ItemCategory {
  return (ITEM_CATEGORIES as readonly string[]).includes(value);
}

export function guessCategory(text: string | null | undefined): ItemCategory {
  const value = (text ?? "").toLowerCase();
  if (/(tnb|elektrik|air|unifi|internet|astro|telekom|bil )/.test(value)) {
    return "bil_utiliti";
  }
  if (/(rumah|sewa|pintu|maintenance|mainten)/.test(value)) {
    return "rumah";
  }
  if (/(kereta|saman|lesen|tol|petrol|minyak|insuran)/.test(value)) {
    return "kereta";
  }
  if (/(kutu|pinjam|loan|bank|ansuran|bayaran balik)/.test(value)) {
    return "duit_kutu";
  }
  if (/(derma|sedekah|zakat|tabung|waqf)/.test(value)) {
    return "derma";
  }
  return "lain-lain";
}
