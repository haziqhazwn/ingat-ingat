"use client";

import { usePathname } from "next/navigation";
import { useLanguage, type Language } from "@/lib/i18n";

const OPTIONS: { value: Language; label: string }[] = [
  { value: "bm", label: "BM" },
  { value: "en", label: "EN" },
];

export default function LanguageToggle() {
  const { lang, setLang, t } = useLanguage();
  const pathname = usePathname();

  if (pathname === "/login") return null;

  return (
    <div className="flex items-center justify-center gap-2 pb-4 pt-2">
      <span className="sr-only">{t("language_label")}</span>
      <div
        role="group"
        aria-label={t("language_label")}
        className="flex items-center rounded-full bg-white p-1 ring-1 ring-biru/20"
      >
        {OPTIONS.map((option) => {
          const selected = lang === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setLang(option.value)}
              aria-pressed={selected}
              className={`h-9 min-w-12 rounded-full px-3 text-sm font-bold transition-colors ${
                selected
                  ? "bg-utama text-white shadow-sm"
                  : "text-teks/60 hover:text-utama"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
