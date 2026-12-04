"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Car,
  Check,
  Coins,
  HeartHandshake,
  Home,
  Inbox,
  Lightbulb,
  Loader2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import SkeletonList from "@/components/SkeletonList";
import { useToast } from "@/components/Toast";
import { categoryLabel } from "@/lib/items";
import { useLanguage } from "@/lib/i18n";
import { buildItemSpeechText } from "@/lib/speech";
import { useSpeech } from "@/lib/use-speech";
import { daysUntil, formatMalayDate, isOverdue } from "@/lib/utils/dates";
import { getErrorMessage } from "@/lib/utils/errors";
import type { Item, ItemCategory } from "@/lib/supabase/types";

const CATEGORY_ICONS: Record<ItemCategory, LucideIcon> = {
  bil_utiliti: Lightbulb,
  rumah: Home,
  kereta: Car,
  duit_kutu: Coins,
  derma: HeartHandshake,
  "lain-lain": Inbox,
};

type ItemGroup = {
  key: "lewat" | "belum" | "sudah";
  title: string;
  items: Item[];
};

export default function ListPage() {
  const { lang, t } = useLanguage();
  const [items, setItems] = useState<Item[] | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const speech = useSpeech();
  const { showToast } = useToast();

  useEffect(() => {
    let cancelled = false;
    fetch("/api/items")
      .then((res) => res.json())
      .then((data: { items?: Item[] }) => {
        if (!cancelled) setItems(data.items ?? []);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const groups = useMemo<ItemGroup[]>(() => {
    const paid: Item[] = [];
    const overdue: Item[] = [];
    const unpaid: Item[] = [];

    for (const item of items ?? []) {
      if (item.status === "sudah_bayar") {
        paid.push(item);
      } else if (
        item.status === "lewat" ||
        (item.due_date !== null && isOverdue(item.due_date))
      ) {
        overdue.push(item);
      } else {
        unpaid.push(item);
      }
    }

    const byDueDate = (a: Item, b: Item) =>
      (a.due_date ?? "9999-12-31").localeCompare(b.due_date ?? "9999-12-31");

    const allGroups: ItemGroup[] = [
      { key: "lewat", title: t("overdue_exclaim"), items: overdue.sort(byDueDate) },
      { key: "belum", title: t("unpaid"), items: unpaid.sort(byDueDate) },
      { key: "sudah", title: t("paid_section"), items: paid.sort(byDueDate) },
    ];
    return allGroups.filter((group) => group.items.length > 0);
  }, [items, t]);

  async function markAsPaid(item: Item) {
    setMarkingId(item.id);
    try {
      const res = await fetch(`/api/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "sudah_bayar" }),
      });
      if (!res.ok) {
        showToast(t("mark_paid_error"), "error");
        return;
      }
      setItems((prev) =>
        prev
          ? prev.map((entry) =>
              entry.id === item.id
                ? {
                    ...entry,
                    status: "sudah_bayar",
                    updated_at: new Date().toISOString(),
                  }
                : entry
            )
          : prev
      );
      showToast(t("marked_paid_toast"));
    } catch (error) {
      showToast(getErrorMessage(error, t("mark_paid_error")), "error");
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-8 py-2 pb-8">
      <h1 className="text-3xl font-bold text-teks">{t("list_title")}</h1>

      {speech.error && (
        <p className="rounded-2xl bg-amber-50 px-5 py-4 text-lg text-amber-900 ring-1 ring-amber-300">
          {speech.error}
        </p>
      )}

      {items === null ? (
        <SkeletonList rows={3} buttonPlaceholder />
      ) : groups.length === 0 ? (
        <div className="rounded-3xl bg-hijau-lembut p-6 text-center">
          <p className="text-2xl font-bold text-teks">{t("no_bills_at_all")}</p>
        </div>
      ) : (
        <div className="space-y-10">
          {groups.map((group) => (
            <section key={group.key} className="space-y-4">
              <h2
                className={`text-2xl font-bold ${
                  group.key === "lewat"
                    ? "text-red-700"
                    : group.key === "belum"
                      ? "text-amber-700"
                      : "text-hijau"
                }`}
              >
                {group.title} ({group.items.length})
              </h2>

              <ul className="space-y-4">
                {group.items.map((item) => {
                  const Icon =
                    CATEGORY_ICONS[item.category as ItemCategory] ?? Inbox;
                  const isPaid = item.status === "sudah_bayar";
                  const isLewat = group.key === "lewat";
                  const isSpeakingThis =
                    speech.state !== "idle" && speech.activeKey === item.id;

                  return (
                    <li
                      key={item.id}
                      className={`rounded-3xl p-6 ring-1 ${
                        isPaid
                          ? "bg-hijau-lembut/60 ring-hijau/20 opacity-80"
                          : isLewat
                            ? "bg-red-50 ring-red-200"
                            : "bg-amber-50 ring-amber-200"
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <span
                          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${
                            isPaid
                              ? "bg-white text-hijau"
                              : isLewat
                                ? "bg-white text-red-600"
                                : "bg-white text-amber-600"
                          }`}
                        >
                          <Icon className="h-8 w-8" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="truncate text-2xl font-bold text-teks">
                            {item.title}
                          </p>
                          <div className="flex flex-wrap gap-x-4 text-xl text-teks/80">
                            {item.amount !== null && (
                              <span className="font-semibold">
                                RM{item.amount.toFixed(2)}
                              </span>
                            )}
                            {item.due_date !== null && (
                              <span>
                                {formatMalayDate(item.due_date, lang)}
                                {isLewat && (
                                  <span className="ml-2 font-bold text-red-700">
                                    ({t("days_overdue_short", {
                                      days: -daysUntil(item.due_date),
                                    })})
                                  </span>
                                )}
                              </span>
                            )}
                            <span className="text-base text-teks/60">
                              {categoryLabel(
                                item.category as ItemCategory,
                                lang
                              )}
                            </span>
                          </div>
                          {isPaid && (
                            <p className="text-lg text-hijau">
                              {t("paid_on")}{" "}
                              {formatMalayDate(item.updated_at, lang)}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (isSpeakingThis) {
                            speech.stop();
                          } else {
                            speech.speak(buildItemSpeechText(item), item.id);
                          }
                        }}
                        className={`mt-4 flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl px-5 text-xl font-bold transition-colors ${
                          isSpeakingThis
                            ? "bg-utama text-white shadow-md"
                            : "bg-white text-utama ring-1 ring-utama/30 hover:bg-biru-lembut"
                        }`}
                      >
                        {isSpeakingThis && speech.state === "loading"
                          ? t("reading")
                          : isSpeakingThis
                            ? t("stop")
                            : `🔊 ${t("listen")}`}
                      </button>

                      {!isPaid && (
                        <button
                          type="button"
                          onClick={() => markAsPaid(item)}
                          disabled={markingId === item.id}
                          className="mt-4 flex min-h-20 w-full items-center justify-center gap-3 rounded-2xl bg-hijau px-6 text-2xl font-bold text-white shadow-md transition-colors hover:bg-hijau/90 active:scale-[0.98] disabled:opacity-60"
                        >
                          {markingId === item.id ? (
                            <>
                              <Loader2
                                className="h-8 w-8 animate-spin"
                                aria-hidden="true"
                              />
                              {t("saving")}
                            </>
                          ) : (
                            <>
                              <Check className="h-8 w-8" aria-hidden="true" />
                              ✅ {t("paid")}
                            </>
                          )}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <div className="mt-auto pb-4 text-center">
        <Link
          href="/"
          className="inline-flex min-h-16 w-full items-center justify-center rounded-2xl bg-hijau px-6 text-2xl font-bold text-white shadow-md"
        >
          {t("back")}
        </Link>
      </div>
    </div>
  );
}
