"use client";

import { useEffect } from "react";
import MakReminders from "@/components/family/MakReminders";
import { MEMBER_ID_STORAGE_KEY } from "@/lib/member-session";
import { useLanguage } from "@/lib/i18n";

export default function FamilyRemindersPage() {
  const { t } = useLanguage();

  useEffect(() => {
    const memberId = window.localStorage.getItem(MEMBER_ID_STORAGE_KEY);
    if (!memberId) {
      window.location.assign("/login");
    }
  }, []);

  return (
    <div className="flex flex-col gap-6 py-2 pb-8">
      <h1 className="text-2xl font-bold tracking-tight text-teks">
        {t("mak_reminders_title")}
      </h1>

      <div className="content-in">
        <MakReminders />
      </div>
    </div>
  );
}
