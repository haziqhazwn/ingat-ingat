"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, HeartHandshake, Users } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

const SUB_VIEW_ROUTES = ["/dashboard", "/login", "/family-reminders"];

export default function Header() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const isSubView = SUB_VIEW_ROUTES.includes(pathname);

  return (
    <header className="sticky top-0 z-10 border-b border-biru/20 bg-krim/90 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-4 py-3 sm:max-w-2xl">
        {isSubView ? (
          <Link
            href="/"
            aria-label={t("back_home")}
            className="flex h-11 items-center gap-2 rounded-xl px-3 text-base font-semibold text-teks/80 transition-colors hover:bg-biru-lembut hover:text-utama focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            {t("back")}
          </Link>
        ) : (
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-biru to-hijau text-white shadow-sm">
              <HeartHandshake className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-xl font-bold tracking-tight text-teks">Ingat-Ingat</span>
          </div>
        )}
        {pathname !== "/dashboard" && (
          <Link
            href="/dashboard"
            title="Papan pemantau keluarga"
            className="flex min-h-12 items-center gap-2 rounded-2xl bg-biru-tua px-4 text-base font-semibold text-white shadow-md shadow-biru-tua/30 transition duration-150 hover:bg-biru-tua/90 active:scale-[0.97] focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2"
          >
            <Users className="h-5 w-5" aria-hidden="true" />
            Keluarga
          </Link>
        )}
      </div>
    </header>
  );
}
