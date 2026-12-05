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
    <div className="flex items-center justify-center gap-2 pt-2 pb-[calc(2rem+env(safe-area-inset-bottom))]">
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
              className={`min-h-11 min-w-14 rounded-full px-4 text-sm font-semibold transition duration-150 focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2 ${
                selected
                  ? "bg-biru-tua text-white shadow-sm"
                  : "text-teks/80 hover:text-biru-tua"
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
