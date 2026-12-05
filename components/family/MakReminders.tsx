"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Plus, Send } from "lucide-react";
import SkeletonList from "@/components/SkeletonList";
import { useToast } from "@/components/Toast";
import { MEMBER_ID_STORAGE_KEY } from "@/lib/member-session";
import { useLanguage, type TranslationKey } from "@/lib/i18n";
import { daysUntil, formatMalayDateShort } from "@/lib/utils/dates";
import { getErrorMessage } from "@/lib/utils/errors";
import type { Reminder } from "@/lib/supabase/types";

type Urgency = "past" | "today" | "soon1" | "soon3" | "soon7" | "normal";

type BadgeText = {
  key: TranslationKey;
  params?: Record<string, string | number>;
};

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

const STATUS_LABELS: Record<string, TranslationKey> = {
  aktif: "unpaid",
  selesai: "reminder_done",
  terlepas: "missed_exclaim",
};

function urgencyFor(reminder: Reminder): Urgency {
  const days = daysUntil(reminder.reminder_date);
  if (days < 0) return "past";
  if (days === 0) return "today";
  if (days === 1) return "soon1";
  if (days <= 3) return "soon3";
  if (days <= 7) return "soon7";
  return "normal";
}

function badgeTextFor(reminder: Reminder, urgency: Urgency): BadgeText {
  if (urgency === "past") return { key: "missed_exclaim" };
  const days = daysUntil(reminder.reminder_date);
  if (days === 0) return { key: "today" };
  if (days === 1) return { key: "tomorrow" };
  return { key: "days_left", params: { days } };
}

type MakRemindersProps = {
  onActiveCountChange?: (count: number) => void;
};

export default function MakReminders({
  onActiveCountChange,
}: MakRemindersProps) {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const [reminders, setReminders] = useState<Reminder[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/reminders/family")
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { reminders?: Reminder[] };
        return data.reminders ?? null;
      })
      .then((reminders) => {
        if (!cancelled) setReminders(reminders);
      })
      .catch(() => {
        if (!cancelled) setReminders([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const active = (reminders ?? []).filter(
    (reminder) => reminder.status === "aktif"
  );
  const done = (reminders ?? []).filter(
    (reminder) => reminder.status !== "aktif"
  );

  useEffect(() => {
    onActiveCountChange?.(active.length);
  }, [active.length, onActiveCountChange]);

  async function sendReminder(reminder: Reminder) {
    const memberId = window.localStorage.getItem(MEMBER_ID_STORAGE_KEY);
    setBusyId(reminder.id);
    try {
      const res = await fetch(`/api/reminders/${reminder.id}/notify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ member_id: memberId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        showToast(data.error ?? t("send_reminder_error"), "error");
        return;
      }
      showToast(t("reminder_sent_to_mak"), "success");
    } catch (error) {
      showToast(getErrorMessage(error, t("send_reminder_error")), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = newTitle.trim();
    if (trimmedTitle === "" || newDate === "") return;

    setSaving(true);
    try {
      const res = await fetch("/api/reminders/family", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          reminder_date: newDate,
        }),
      });
      const data = (await res.json()) as {
        reminder?: Reminder;
        error?: string;
      };
      if (!res.ok || !data.reminder) {
        showToast(data.error ?? t("save_error"), "error");
        return;
      }
      setReminders((prev) =>
        prev ? [...prev, data.reminder!] : [data.reminder!]
      );
      setNewTitle("");
      setNewDate("");
      setAdding(false);
      showToast(t("edit_saved"));
    } catch (error) {
      showToast(getErrorMessage(error, t("save_error")), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <button
        type="button"
        onClick={() => setAdding((current) => !current)}
        className="flex h-12 items-center justify-center gap-2 rounded-xl bg-biru-tua px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-biru/80 active:scale-[0.97]"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {t("add_reminder_for_mak")}
      </button>

      {adding && (
        <form
          onSubmit={handleAddSubmit}
          className="space-y-4 rounded-2xl border-2 border-biru/30 bg-white p-4 shadow-sm"
        >
          <div className="space-y-1">
            <label
              htmlFor="mak-reminder-title"
              className="block text-sm font-semibold text-teks"
            >
              {t("title")}
            </label>
            <input
              id="mak-reminder-title"
              type="text"
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder={t("reminder_title_placeholder")}
              className="h-11 w-full rounded-xl border-2 border-biru/30 px-3 text-base focus:border-utama focus:outline-none"
              required
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="mak-reminder-date"
              className="block text-sm font-semibold text-teks"
            >
              {t("date_label")}
            </label>
            <input
              id="mak-reminder-date"
              type="date"
              value={newDate}
              onChange={(event) => setNewDate(event.target.value)}
              className="h-11 w-full rounded-xl border-2 border-biru/30 px-3 text-base focus:border-utama focus:outline-none"
              required
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex h-11 items-center gap-2 rounded-xl bg-hijau-tua px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-hijau-tua/90 disabled:opacity-60"
            >
              {saving && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {t("save")}
            </button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              disabled={saving}
              className="h-11 rounded-xl border-2 border-biru/30 bg-white px-4 text-sm font-semibold text-teks transition-colors hover:bg-krim disabled:opacity-60"
            >
              {t("cancel")}
            </button>
          </div>
        </form>
      )}

      {reminders === null ? (
        <SkeletonList rows={3} compact />
      ) : reminders.length === 0 ? (
        <div className="content-in rounded-2xl border-2 border-biru/30 bg-white p-6 text-center shadow-sm">
          <p className="text-lg font-semibold text-teks">
            {t("reminders_empty")}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {active.length > 0 && (
            <section>
              <h2 className="text-lg font-bold tracking-tight text-biru-tua">
                {t("upcoming")} ({active.length})
              </h2>
              <ul className="mt-3 space-y-3">
                {active.map((reminder) => {
                  const urgency = urgencyFor(reminder);
                  const badge = badgeTextFor(reminder, urgency);
                  return (
                    <li
                      key={reminder.id}
                      className={`rounded-2xl border-2 p-4 shadow-sm ${CARD_STYLES[urgency]}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <p className="truncate text-lg font-semibold text-teks">
                            {reminder.title}
                          </p>
                          <p className="text-sm text-teks/80">
                            {formatMalayDateShort(reminder.reminder_date, lang)}
                          </p>
                          <span
                            className={`inline-flex items-center rounded-full px-3 py-0.5 text-sm font-semibold ${BADGE_STYLES[urgency]}`}
                          >
                            {t(badge.key, badge.params)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void sendReminder(reminder)}
                        disabled={busyId === reminder.id}
                        className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-utama px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-utama/90 active:scale-[0.97] disabled:opacity-60"
                      >
                        {busyId === reminder.id ? (
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Send className="h-4 w-4" aria-hidden="true" />
                        )}
                        {t("send_reminder_to_mak")}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {done.length > 0 && (
            <section>
              <h2 className="text-lg font-bold tracking-tight text-hijau-tua">
                {t("reminder_done")} ({done.length})
              </h2>
              <ul className="mt-3 space-y-3">
                {done.map((reminder) => (
                  <li
                    key={reminder.id}
                    className="flex items-start gap-3 rounded-2xl border-2 border-hijau/30 bg-hijau-lembut/60 p-4 shadow-sm"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-hijau-tua">
                      <Check className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-1">
                          <p className="truncate text-base font-semibold text-teks">
                        {reminder.title}
                      </p>
                      <p className="text-sm text-teks/80">
                        {formatMalayDateShort(reminder.reminder_date, lang)}
                      </p>
                      <span className="inline-flex items-center rounded-full bg-white px-3 py-0.5 text-sm font-semibold text-hijau-tua ring-1 ring-hijau/30">
                        {t(STATUS_LABELS[reminder.status] ?? "reminder_done")}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
