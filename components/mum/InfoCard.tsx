"use client";

import { useLanguage } from "@/lib/i18n";

export default function InfoCard({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  const { t } = useLanguage();
  return (
    <div className="rounded-3xl bg-white p-6 ring-1 ring-biru/10">
      <p className="type-label text-biru-tua">{label}</p>
      <p className="mt-1 text-xl font-semibold text-teks">{value ?? t("none_value")}</p>
    </div>
  );
}
