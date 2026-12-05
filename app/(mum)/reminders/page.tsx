"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bell, Calendar, Check, Loader2 } from "lucide-react";
import SkeletonList from "@/components/SkeletonList";
import { useToast } from "@/components/Toast";
import { useLanguage, type TranslationKey } from "@/lib/i18n";
import { daysUntil, formatMalayDateShort } from "@/lib/utils/dates";
import { getErrorMessage } from "@/lib/utils/errors";
import type { Reminder } from "@/lib/supabase/types";

type Urgency = "past" | "today" | "soon1" | "soon3" | "soon7" | "normal";

const FOCUS_RING =
  "focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2";

function urgencyFor(reminder: Reminder): Urgency {
  const days = daysUntil(reminder.reminder_date);
  if (days < 0) return "past";
  if (days === 0) return "today";
  if (days === 1) return "soon1";
  if (days <= 3) return "soon3";
  if (days <= 7) return "soon7";
  return "normal";
}

const CARD_STYLES: Record<Urgency, string> = {
  past: "border-red-300 bg-red-50",
  today: "border-red-300 bg-red-50",
  soon1: "border-red-300 bg-red-50",
  soon3: "border-orange-300 bg-orange-50",
  soon7: "border-amber-300 bg-amber-50",
  normal: "border-biru/30 bg-white",
};

const BADGE_STYLES: Record<Urgency, string> = {
  past: "bg-red-100 text-red-700",
  today: "bg-red-200 text-red-900",
  soon1: "bg-red-100 text-red-700",
  soon3: "bg-orange-100 text-orange-800",
  soon7: "bg-amber-200 text-amber-900",
  normal: "bg-amber-100 text-amber-800",
};

const ICON_STYLES: Record<Urgency, string> = {
  past: "text-red-600",
  today: "text-red-600",
  soon1: "text-red-600",
  soon3: "text-orange-600",
  soon7: "text-amber-600",
  normal: "text-biru-tua",
};

type BadgeText = {
  key: TranslationKey;
  params?: Record<string, string | number>;
};

function badgeTextFor(reminder: Reminder, urgency: Urgency): BadgeText {
  if (urgency === "past") return { key: "missed_exclaim" };
  const days = daysUntil(reminder.reminder_date);
  if (days === 0) return { key: "today" };
  if (days === 1) return { key: "tomorrow" };
  return { key: "days_left", params: { days } };
}

export default function RemindersPage() {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const [reminders, setReminders] = useState<Reminder[] | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/reminders")
      .then((res) => res.json())
      .then((data: { reminders?: Reminder[] }) => {
        if (!cancelled) setReminders(data.reminders ?? []);
      })
      .catch(() => {
        if (!cancelled) setReminders([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const { active, done } = useMemo(() => {
    const activeList: Reminder[] = [];
    const doneList: Reminder[] = [];

    for (const reminder of reminders ?? []) {
      if (reminder.status === "selesai") {
        doneList.push(reminder);
      } else {
        activeList.push(reminder);
      }
    }

    const byDate = (a: Reminder, b: Reminder) =>
      a.reminder_date.localeCompare(b.reminder_date);

    return {
      active: activeList.sort(byDate),
      done: doneList.sort(byDate),
    };
  }, [reminders]);

  async function markDone(reminder: Reminder) {
    setMarkingId(reminder.id);
    try {
      const res = await fetch(`/api/reminders/${reminder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "selesai" }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        showToast(data.error ?? t("reminder_update_error"), "error");
        return;
      }
      setReminders((prev) =>
        prev
          ? prev.map((entry) =>
              entry.id === reminder.id
                ? { ...entry, status: "selesai" }
                : entry
            )
          : prev
      );
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(50);
      }
      showToast(t("reminder_done_toast"), "success", 7000, {
        label: t("undo"),
        onClick: () => {
          void undoMarkDone(reminder);
        },
      });
    } catch (error) {
      showToast(getErrorMessage(error, t("reminder_update_error")), "error");
    } finally {
      setMarkingId(null);
    }
  }

  async function undoMarkDone(reminder: Reminder) {
    setMarkingId(reminder.id);
    try {
      const res = await fetch(`/api/reminders/${reminder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "aktif" }),
      });
      if (!res.ok) {
        showToast(t("reminder_update_error"), "error");
        return;
      }
      setReminders((prev) =>
        prev
          ? prev.map((entry) =>
              entry.id === reminder.id ? { ...entry, status: "aktif" } : entry
            )
          : prev
      );
      showToast(t("undo_done"));
    } catch (error) {
      showToast(getErrorMessage(error, t("reminder_update_error")), "error");
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <div className="content-in flex flex-1 flex-col gap-8 py-2 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-teks">{t("reminders_title")}</h1>
        <Link
          href="/reminder-add"
          className={`inline-flex min-h-12 items-center gap-2 rounded-2xl bg-biru-tua px-5 text-lg font-semibold text-white shadow-md transition-colors hover:bg-biru-tua/90 active:scale-[0.97] ${FOCUS_RING}`}
        >
          <Bell className="h-6 w-6" aria-hidden="true" />
          {t("reminder_add")}
        </Link>
      </div>

      {reminders === null ? (
        <SkeletonList rows={3} />
      ) : reminders.length === 0 ? (
        <div className="content-in rounded-3xl bg-hijau-lembut p-6 text-center">
          <p className="text-xl font-semibold text-teks">
            {t("reminders_empty")}
          </p>
        </div>
      ) : (
        <div className="space-y-10">
          {active.length > 0 && (
            <section>
              <h2 className="sticky top-16 z-[5] -mx-4 bg-krim px-4 pb-4 pt-2 text-xl font-bold tracking-tight text-biru-tua">
                {t("upcoming")} ({active.length})
              </h2>

              <ul className="space-y-4">
                {active.map((reminder, index) => {
                  const urgency = urgencyFor(reminder);
                  const badge = badgeTextFor(reminder, urgency);
                  return (
                    <li
                      key={reminder.id}
                      style={
                        { "--stagger": Math.min(index, 10) } as React.CSSProperties
                      }
                      className={`bill-card rounded-2xl border-2 p-6 shadow-sm ${CARD_STYLES[urgency]}`}
                    >
                      <div className="flex items-start gap-4">
                        <span
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white ${ICON_STYLES[urgency]}`}
                        >
                          <Calendar
                            className="h-7 w-7"
                            aria-hidden="true"
                          />
                        </span>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <p className="text-xl font-semibold text-teks">
                            {reminder.title}
                          </p>
                          <p className="text-base text-teks/80">
                            {formatMalayDateShort(reminder.reminder_date, lang)}
                          </p>
                          <span
                            className={`bill-badge inline-flex items-center rounded-full px-3 py-0.5 text-sm font-semibold ${BADGE_STYLES[urgency]}`}
                          >
                            {t(badge.key, badge.params)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => markDone(reminder)}
                        disabled={markingId === reminder.id}
                        className={`mt-4 flex min-h-16 w-full items-center justify-center gap-3 rounded-xl border-2 border-hijau-tua bg-hijau-tua px-6 text-xl font-semibold text-white shadow-md transition-colors hover:bg-hijau-tua/90 active:scale-[0.98] disabled:opacity-60 ${FOCUS_RING}`}
                      >
                        {markingId === reminder.id ? (
                          <>
                            <Loader2
                              className="h-7 w-7 animate-spin"
                              aria-hidden="true"
                            />
                            {t("saving")}
                          </>
                        ) : (
                          <>
                            <Check className="h-7 w-7" aria-hidden="true" />
                            {t("reminder_done")}
                          </>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {done.length > 0 && (
            <section>
              <h2 className="sticky top-16 z-[5] -mx-4 bg-krim px-4 pb-4 pt-2 text-xl font-bold tracking-tight text-hijau-tua">
                {t("reminder_done")} ({done.length})
              </h2>

              <ul className="space-y-4">
                {done.map((reminder) => (
                  <li
                    key={reminder.id}
                    className="bill-card rounded-2xl border-2 border-hijau/30 bg-hijau-lembut/60 p-6 opacity-80 shadow-sm"
                  >
                    <div className="flex items-start gap-4">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-hijau-tua">
                        <Check className="h-7 w-7" aria-hidden="true" />
                      </span>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <p className="text-xl font-semibold text-teks">
                            {reminder.title}
                          </p>
                          <p className="text-base text-teks/80">
                            {formatMalayDateShort(reminder.reminder_date, lang)}
                          </p>
                          <span className="bill-badge inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-0.5 text-sm font-semibold text-hijau-tua ring-1 ring-hijau/30">
                          <Check className="h-4 w-4" aria-hidden="true" />
                          {t("reminder_done")}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <div className="mt-auto pb-4 text-center">
        <Link
          href="/"
          className={`inline-flex min-h-16 w-full items-center justify-center rounded-2xl bg-white px-6 text-xl font-semibold text-biru-tua ring-1 ring-biru/30 shadow-sm transition-colors hover:bg-biru-lembut active:scale-[0.98] ${FOCUS_RING}`}
        >
          {t("back")}
        </Link>
      </div>
    </div>
  );
}
