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
  Square,
  Volume2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import SkeletonList from "@/components/SkeletonList";
import { useToast } from "@/components/Toast";
import { categoryLabel } from "@/lib/items";
import { useLanguage } from "@/lib/i18n";
import { buildItemSpeechText } from "@/lib/speech";
import { useSpeech } from "@/lib/use-speech";
import { daysUntil, formatMalayDateShort, isOverdue } from "@/lib/utils/dates";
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

function vibrate(ms: number | number[] = 10) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(ms);
  }
}

export default function ListPage() {
  const { lang, t } = useLanguage();
  const [items, setItems] = useState<Item[] | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [justPaidId, setJustPaidId] = useState<string | null>(null);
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

  async function patchItemStatus(item: Item, status: string) {
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      showToast(t("mark_paid_error"), "error");
      return false;
    }
    setItems((prev) =>
      prev
        ? prev.map((entry) =>
            entry.id === item.id
              ? {
                  ...entry,
                  status,
                  updated_at: new Date().toISOString(),
                }
              : entry
          )
        : prev
    );
    return true;
  }

  async function markAsPaid(item: Item) {
    setMarkingId(item.id);
    try {
      const ok = await patchItemStatus(item, "sudah_bayar");
      if (!ok) return;
      vibrate(50);
      setJustPaidId(item.id);
      window.setTimeout(() => {
        setJustPaidId((current) =>
          current === item.id ? null : current
        );
      }, 2000);
      showToast(t("marked_paid_toast"), "success", 7000, {
        label: t("undo"),
        onClick: () => {
          void undoMarkPaid(item);
        },
      });
    } catch (error) {
      showToast(getErrorMessage(error, t("mark_paid_error")), "error");
    } finally {
      setMarkingId(null);
    }
  }

  async function undoMarkPaid(item: Item) {
    setMarkingId(item.id);
    try {
      const ok = await patchItemStatus(item, item.status);
      if (!ok) return;
      showToast(t("undo_done"));
    } catch (error) {
      showToast(getErrorMessage(error, t("mark_paid_error")), "error");
    } finally {
      setMarkingId(null);
    }
  }

  const hasOverdue = groups.some((group) => group.key === "lewat");

  return (
    <div className="content-in flex flex-1 flex-col gap-8 py-2 pb-8">
      <h1 className="text-3xl font-bold tracking-tight text-teks">{t("list_title")}</h1>

      {speech.error && (
        <p className="rounded-2xl bg-amber-50 px-5 py-4 text-lg text-amber-900 ring-1 ring-amber-300">
          {speech.error}
        </p>
      )}

      {items === null ? (
        <SkeletonList rows={3} buttonPlaceholder />
      ) : groups.length === 0 ? (
        <div className="content-in rounded-3xl bg-hijau-lembut p-6 text-center">
          <p className="text-xl font-semibold text-teks">{t("no_bills_at_all")}</p>
        </div>
      ) : (
        <>
          {!hasOverdue && (
            <p className="content-in rounded-2xl bg-hijau-lembut px-5 py-4 text-lg font-medium text-hijau-tua ring-1 ring-hijau/30">
              {t("no_overdue_note")}
            </p>
          )}

          <div className="space-y-10">
            {groups.map((group) => (
              <section key={group.key}>
                <h2
                  className={`sticky top-16 z-[5] -mx-4 bg-krim px-4 pb-4 pt-2 text-xl font-bold tracking-tight ${
                    group.key === "lewat"
                      ? "text-red-700"
                      : group.key === "belum"
                        ? "text-amber-700"
                        : "text-hijau-tua"
                  }`}
                >
                  {group.title} ({group.items.length})
                </h2>

                <ul className="space-y-4">
                  {group.items.map((item, index) => {
                    const Icon =
                      CATEGORY_ICONS[item.category as ItemCategory] ?? Inbox;
                    const isPaid = item.status === "sudah_bayar";
                    const isLewat = group.key === "lewat";
                    const isSpeakingThis =
                      speech.state !== "idle" && speech.activeKey === item.id;

                    let badgeText: string;
                    let badgeClass: string;
                    if (isPaid) {
                      badgeText = t("paid_badge");
                      badgeClass = "bg-white text-hijau-tua ring-1 ring-hijau/30";
                    } else if (isLewat) {
                      badgeText =
                        item.due_date !== null
                          ? t("days_overdue_short", {
                              days: -daysUntil(item.due_date),
                            })
                          : t("overdue_exclaim");
                      badgeClass = "bg-red-100 text-red-700";
                    } else if (item.due_date === null) {
                      badgeText = t("unpaid");
                      badgeClass = "bg-amber-100 text-amber-800";
                    } else if (daysUntil(item.due_date) === 0) {
                      badgeText = t("today");
                      badgeClass = "bg-amber-200 text-amber-900";
                    } else {
                      badgeText = t("days_left", {
                        days: daysUntil(item.due_date),
                      });
                      badgeClass = "bg-amber-100 text-amber-800";
                    }

                    return (
                      <li
                        key={item.id}
                        style={
                          {
                            "--stagger": Math.min(index, 10),
                          } as React.CSSProperties
                        }
                        className={`bill-card ${
                          isPaid && item.id === justPaidId
                            ? "paid-card-in"
                            : ""
                        } rounded-2xl border-2 p-6 shadow-sm ${
                          isPaid
                            ? "border-hijau/30 bg-hijau-lembut/60 opacity-80"
                            : isLewat
                              ? "border-red-300 bg-red-50"
                              : "border-biru/30 bg-white"
                        }`}
                      >
                        <div className="flex items-start gap-4">
                          <span
                            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white ${
                              isPaid
                                ? "text-hijau-tua"
                                : isLewat
                                  ? "text-red-600"
                                  : "text-biru-tua"
                            }`}
                          >
                            <Icon className="h-7 w-7" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <p className="truncate text-xl font-semibold text-teks">
                              {item.title}
                            </p>
                            {item.amount !== null ? (
                              <p className="text-2xl font-semibold tabular-nums text-teks">
                                RM{item.amount.toFixed(2)}
                              </p>
                            ) : (
                              <p className="text-base font-medium text-teks/80">
                                {t("no_amount")}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-2">
                              {(isPaid || item.due_date !== null) && (
                              <span
                                className={`text-base ${
                                  isPaid ? "text-hijau-tua" : "text-teks/80"
                                }`}
                              >
                                  {isPaid
                                    ? `${t("paid_on")} ${formatMalayDateShort(
                                        item.updated_at,
                                        lang
                                      )}`
                                    : formatMalayDateShort(item.due_date!, lang)}
                                </span>
                              )}
                              <span
                                className={`bill-badge inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-sm font-semibold ${badgeClass} ${
                                  isPaid && item.id === justPaidId
                                    ? "badge-confirm"
                                    : ""
                                }`}
                              >
                                {isPaid && (
                                  <Check
                                    className="bill-badge-check h-4 w-4"
                                    aria-hidden="true"
                                  />
                                )}
                                {badgeText}
                              </span>
                            </div>
                            <p className="text-base text-teks/80">
                              {categoryLabel(
                                item.category as ItemCategory,
                                lang
                              )}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (isSpeakingThis) {
                              speech.stop();
                            } else {
                              speech.speak(
                                buildItemSpeechText(item, lang),
                                item.id,
                                lang
                              );
                            }
                          }}
                            className={`mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border-2 px-4 text-base font-medium transition-colors focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2 ${
                            isSpeakingThis
                              ? "border-utama bg-utama text-white shadow-md"
                              : "border-slate-300 bg-white text-utama hover:bg-biru-lembut"
                          }`}
                        >
                          {isSpeakingThis && speech.state === "loading" ? (
                            <Loader2
                              className="h-5 w-5 animate-spin"
                              aria-hidden="true"
                            />
                           ) : isSpeakingThis ? (
                            <Square
                              className="playing-pulse h-4 w-4 fill-current"
                              aria-hidden="true"
                            />
                          ) : (
                            <Volume2 className="h-5 w-5" aria-hidden="true" />
                          )}
                          {isSpeakingThis && speech.state === "loading"
                            ? t("reading")
                            : isSpeakingThis
                              ? t("stop")
                              : t("listen")}
                        </button>

                        {!isPaid && (
                          <button
                            type="button"
                            onClick={() => markAsPaid(item)}
                            disabled={markingId === item.id}
                            className="mt-3 flex min-h-20 w-full items-center justify-center gap-3 rounded-xl border-2 border-hijau-tua bg-hijau-tua px-6 text-2xl font-semibold text-white shadow-md transition-colors hover:bg-hijau-tua/90 active:scale-[0.98] focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2 disabled:opacity-60"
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
                                {t("paid")}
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
        </>
      )}

      <div className="mt-auto pb-4 text-center">
        <Link
          href="/"
            className="inline-flex min-h-16 w-full items-center justify-center rounded-2xl bg-white px-6 text-xl font-semibold text-biru-tua ring-1 ring-biru/30 shadow-sm transition-colors hover:bg-biru-lembut active:scale-[0.98] focus-visible:ring-3 focus-visible:ring-utama/50"
        >
          {t("back")}
        </Link>
      </div>
    </div>
  );
}
