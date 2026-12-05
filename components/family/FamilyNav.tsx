"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, LayoutDashboard, Receipt, Send } from "lucide-react";
import { useLanguage, type TranslationKey } from "@/lib/i18n";

type NavItem = {
  href: string;
  labelKey: TranslationKey;
  icon: typeof LayoutDashboard;
  matchPrefixes: string[];
};

const ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    labelKey: "dashboard_tab",
    icon: LayoutDashboard,
    matchPrefixes: ["/dashboard"],
  },
  {
    href: "/dashboard",
    labelKey: "bills_tab",
    icon: Receipt,
    matchPrefixes: ["/add"],
  },
  {
    href: "/family-reminders",
    labelKey: "reminders_tab",
    icon: Bell,
    matchPrefixes: ["/family-reminders"],
  },
  {
    href: "/connect",
    labelKey: "connect_telegram_nav",
    icon: Send,
    matchPrefixes: ["/connect"],
  },
];

export default function FamilyNav() {
  const pathname = usePathname();
  const { t } = useLanguage();

  return (
    <nav
      aria-label={t("family_title")}
      className="grid grid-cols-4 gap-2 rounded-2xl border-2 border-biru/20 bg-white p-2 shadow-sm"
    >
      {ITEMS.map((item) => {
        const active = item.matchPrefixes.some((prefix) =>
          pathname.startsWith(prefix)
        );
        const Icon = item.icon;
        return (
          <Link
            key={item.labelKey}
            href={item.href}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-xs font-bold transition-colors sm:text-sm ${
              active
                ? "bg-biru-tua text-white shadow-sm"
                : "text-teks/70 hover:bg-biru-lembut"
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span className="leading-tight">{t(item.labelKey)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
