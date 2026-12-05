"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import Button from "@/components/Button";
import { categoryLabel, ITEM_CATEGORIES } from "@/lib/items";
import { useLanguage, type TranslationKey } from "@/lib/i18n";
import { getErrorMessage } from "@/lib/utils/errors";
import type { ItemCategory } from "@/lib/supabase/types";

const FOCUS_RING =
  "focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2";

const INPUT_STYLES =
  "h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none";

const RECURRENCE_OPTIONS: ReadonlyArray<{
  value: string;
  labelKey: TranslationKey;
}> = [
  { value: "", labelKey: "recurrence_none" },
  { value: "setiap_bulan", labelKey: "recurrence_monthly" },
  { value: "setiap_minggu", labelKey: "recurrence_weekly" },
  { value: "setiap_tahun", labelKey: "recurrence_yearly" },
];

export default function ManualAddPage() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ItemCategory>("bil_utiliti");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [recurrence, setRecurrence] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flowEpochRef = useRef(0);

  function resetFlow() {
    flowEpochRef.current += 1;
    if (savedTimerRef.current) {
      clearTimeout(savedTimerRef.current);
      savedTimerRef.current = null;
    }
    setTitle("");
    setCategory("bil_utiliti");
    setAmount("");
    setDueDate("");
    setRecurrence("");
    setBusy(false);
    setError(null);
    setSaved(false);
  }

  useLayoutEffect(() => {
    return () => resetFlow();
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const epoch = flowEpochRef.current;

    const parsedAmount = amount.trim() === "" ? null : Number(amount);

    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          amount:
            parsedAmount !== null && Number.isFinite(parsedAmount)
              ? parsedAmount
              : null,
          due_date: dueDate || null,
          recurrence: recurrence || null,
          ai_explanation: { source: "manual" },
        }),
      });
      const data = (await res.json()) as { item?: unknown; error?: string };

      if (epoch !== flowEpochRef.current) return;

      if (!res.ok || !data.item) {
        setError(data.error ?? t("save_error"));
        return;
      }

      setSaved(true);
      savedTimerRef.current = setTimeout(() => router.push("/list"), 1500);
    } catch (error) {
      if (epoch !== flowEpochRef.current) return;
      setError(getErrorMessage(error, t("save_error")));
    } finally {
      setBusy(false);
    }
  }

  if (saved) {
    return (
      <div className="content-in flex flex-1 flex-col items-center justify-center gap-6 py-16 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-hijau-tua text-white shadow-lg">
          <Check className="h-12 w-12" aria-hidden="true" />
        </div>
        <p className="text-3xl font-bold tracking-tight text-teks">{t("saved_success")}</p>
        <p className="text-xl text-teks/80">{t("going_to_list")}</p>
      </div>
    );
  }

  return (
    <div className="content-in flex flex-1 flex-col gap-8 py-4 pb-8">
      <h1 className="text-3xl font-bold tracking-tight text-teks">{t("manual_add_title")}</h1>

      <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-8">
        <div className="space-y-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-biru/10">
          <div className="space-y-2">
            <label
              htmlFor="manual-title"
              className="type-label block text-teks"
            >
              {t("title")}
            </label>
            <input
              id="manual-title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t("item_title_placeholder")}
              className={INPUT_STYLES}
              autoComplete="off"
              required
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="manual-category"
              className="type-label block text-teks"
            >
              {t("category")}
            </label>
            <select
              id="manual-category"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as ItemCategory)
              }
              className={INPUT_STYLES}
            >
              {ITEM_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {categoryLabel(value, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="manual-amount"
              className="type-label block text-teks"
            >
              {t("amount_rm")}
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-5 flex items-center text-2xl font-bold text-teks/50"
              >
                RM
              </span>
              <input
                id="manual-amount"
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder={t("amount_placeholder")}
                className="h-16 w-full rounded-2xl border-2 border-biru/30 bg-white pl-16 pr-5 text-2xl focus:border-utama focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="manual-due"
              className="type-label block text-teks"
            >
              {t("due_date")}
            </label>
            <input
              id="manual-due"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className={INPUT_STYLES}
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="manual-recurrence"
              className="type-label block text-teks"
            >
              {t("ulangan")}
            </label>
            <select
              id="manual-recurrence"
              value={recurrence}
              onChange={(event) => setRecurrence(event.target.value)}
              className={INPUT_STYLES}
            >
              {RECURRENCE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-2xl bg-amber-50 px-5 py-4 text-lg text-amber-900 ring-1 ring-amber-300"
          >
            {error}
          </p>
        )}

        <div className="sticky bottom-0 z-10 -mx-4 mt-auto space-y-3 border-t border-biru/20 bg-krim/95 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur">
          <Button
            type="submit"
            variant="success"
            size="lg"
            disabled={busy || title.trim() === ""}
          >
            {busy ? (
              <>
                <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
                {t("saving")}
              </>
            ) : (
              <>
                <Check className="h-7 w-7" aria-hidden="true" />
                {t("save")}
              </>
            )}
          </Button>
          <Link
            href="/"
            className={`flex min-h-12 w-full items-center justify-center rounded-2xl px-6 text-xl font-semibold text-biru-tua underline-offset-4 transition duration-150 hover:underline active:scale-[0.97] ${FOCUS_RING}`}
          >
            {t("cancel")}
          </Link>
        </div>
      </form>
    </div>
  );
}
