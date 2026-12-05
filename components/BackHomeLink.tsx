"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

export default function BackHomeLink() {
  const { t } = useLanguage();

  return (
    <Link
      href="/"
      aria-label={t("back_home")}
      className="flex h-11 w-fit items-center gap-2 rounded-xl px-3 text-base font-bold text-teks/70 transition-colors hover:bg-biru-lembut hover:text-utama"
    >
      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
      {t("back")}
    </Link>
  );
}
