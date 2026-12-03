import type { ItemCategory } from "@/lib/supabase/types";

export const ITEM_CATEGORIES = [
  "bil_utiliti",
  "rumah",
  "kereta",
  "duit_kutu",
  "derma",
  "lain-lain",
] as const satisfies readonly ItemCategory[];

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  bil_utiliti: "Bil Utiliti",
  rumah: "Rumah",
  kereta: "Kereta",
  duit_kutu: "Duit Kutu",
  derma: "Derma",
  "lain-lain": "Lain-lain",
};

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
