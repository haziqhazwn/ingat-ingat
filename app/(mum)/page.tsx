"use client";

import { useLayoutEffect, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Calendar, Camera, FileText, Loader2, Mic, Pencil, Send } from "lucide-react";
import InstallPrompt from "@/components/mum/InstallPrompt";
import Onboarding from "@/components/mum/Onboarding";
import PhotoSourceSheet, { type PhotoSource } from "@/components/mum/PhotoSourceSheet";
import { useLanguage } from "@/lib/i18n";
import { saveTempResult } from "@/lib/temp-results";
import { useGreeting } from "@/lib/use-greeting";
import { formatMalayDate } from "@/lib/utils/dates";
import { getErrorMessage } from "@/lib/utils/errors";
import type { AnalyzedLetter } from "@/lib/ai/analyze-letter";
import type { Item } from "@/lib/supabase/types";

type AnalyzeResponse = AnalyzedLetter | { error: string };

type MumTelegramStatus = {
  connected: boolean;
  link: string | null;
};

const FOCUS_RING =
  "focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2";

export default function MumHomePage() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [nextItem, setNextItem] = useState<Item | null>(null);
  const [telegramLoading, setTelegramLoading] = useState(true);
  const [makTelegram, setMakTelegram] = useState<MumTelegramStatus | null>(null);
  const greeting = useGreeting(lang === "bm" ? "ms" : "en");

  useLayoutEffect(() => {
    return () => {
      setSheetOpen(false);
      setDragOver(false);
      setError(null);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/items")
      .then((res) => res.json())
      .then((data: { items?: Item[] }) => {
        if (cancelled) return;
        const pending = (data.items ?? []).filter(
          (item) => item.status !== "sudah_bayar"
        );
        setNextItem(pending[0] ?? null);
      })
      .catch(() => {
        if (!cancelled) setNextItem(null);
      })
      .finally(() => {
        if (!cancelled) setItemsLoading(false);
      });

    function loadTelegramStatus() {
      fetch("/api/telegram/mum-link")
        .then((res) => res.json())
        .then((data: MumTelegramStatus) => {
          if (!cancelled) setMakTelegram(data);
        })
        .catch(() => {
          if (!cancelled) setMakTelegram(null);
        })
        .finally(() => {
          if (!cancelled) setTelegramLoading(false);
        });
    }

    loadTelegramStatus();

    let recheckTimer: ReturnType<typeof setTimeout> | undefined;
    function handleRecheck() {
      loadTelegramStatus();
      clearTimeout(recheckTimer);
      recheckTimer = setTimeout(loadTelegramStatus, 3000);
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        handleRecheck();
      }
    }
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleRecheck);

    return () => {
      cancelled = true;
      clearTimeout(recheckTimer);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleRecheck);
    };
  }, []);

  function handleSourcePick(source: PhotoSource) {
    setSheetOpen(false);
    if (analyzing) return;
    if (source === "camera") {
      cameraInputRef.current?.click();
    } else {
      galleryInputRef.current?.click();
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void analyzeFile(file);
  }

  function handleDragOver(event: React.DragEvent) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    if (!dragOver) setDragOver(true);
  }

  function handleDragLeave(event: React.DragEvent) {
    if (event.currentTarget.contains(event.relatedTarget as Node)) return;
    setDragOver(false);
  }

  function handleDrop(event: React.DragEvent) {
    event.preventDefault();
    setDragOver(false);
    if (analyzing) return;
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    void analyzeFile(file);
  }

  async function analyzeFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError(t("file_not_image"));
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const preview = await fileToPreviewDataUrl(file);
      const formData = new FormData();
      formData.append("image", file);
      formData.append("language", lang);

      const res = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as AnalyzeResponse;

      if (!res.ok || "error" in data) {
        setError("error" in data ? data.error : t("analyze_error"));
        return;
      }

      const tempId = saveTempResult(preview, data);
      router.push(`/result?id=${tempId}`);
    } catch (error) {
      setError(getErrorMessage(error, t("analyze_error")));
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div
      className="content-in flex flex-1 flex-col gap-10 py-6"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <Onboarding />

      <div
        className="section-in space-y-2 text-center"
        style={{ "--stagger": 0 } as React.CSSProperties}
      >
        <h1
          key={greeting ?? "default"}
          className="text-4xl font-bold leading-tight tracking-tight text-teks sm:text-5xl"
        >
          {greeting ?? t("greeting_default")}
        </h1>
        <p className="text-base text-teks/80">{t("tagline")}</p>
      </div>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        disabled={analyzing}
        onChange={handleFileChange}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        disabled={analyzing}
        onChange={handleFileChange}
      />

      {telegramLoading ? (
        <div
          className="min-h-14 w-full animate-pulse rounded-2xl bg-white ring-1 ring-teks/10"
          aria-hidden="true"
        />
      ) : makTelegram !== null && !makTelegram.connected && makTelegram.link ? (
        <div className="space-y-2">
          <a
            href={makTelegram.link}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-biru-tua px-6 text-lg font-semibold text-white shadow-md shadow-biru-tua/30 transition duration-150 hover:bg-biru-tua/90 active:scale-[0.97] ${FOCUS_RING}`}
          >
            <Send className="h-6 w-6" aria-hidden="true" />
            {t("connect_telegram")}
          </a>
          <p className="text-center text-sm text-teks/80">
            {t("open_telegram_instruction")}
          </p>
        </div>
      ) : null}

      <div className="space-y-6">
        <section
          aria-labelledby="section-bills"
          className={`section-in rounded-3xl p-5 shadow-sm ${
            dragOver
              ? "bg-hijau-lembut/50 ring-2 ring-hijau-tua"
              : "bg-white ring-1 ring-biru/10"
          }`}
          style={{ "--stagger": 1 } as React.CSSProperties}
        >
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-hijau-lembut text-hijau-tua">
              <FileText className="h-7 w-7" aria-hidden="true" />
            </span>
            <h2
              id="section-bills"
              className="text-xl font-bold tracking-tight text-teks"
            >
              {t("section_bills")}
            </h2>
          </div>

          <div className="space-y-3">
            {analyzing ? (
              <div
                aria-live="polite"
                className="flex min-h-24 w-full items-center justify-center gap-4 rounded-3xl bg-hijau-lembut px-6 text-2xl font-semibold text-hijau-tua"
              >
                <Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" />
                {t("reading_letter")}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                className={`press flex min-h-24 w-full items-center justify-center gap-4 rounded-3xl bg-hijau-tua px-6 text-2xl font-semibold text-white shadow-lg shadow-hijau-tua/30 hover:bg-hijau-tua/90 ${FOCUS_RING}`}
              >
                <Camera className="h-10 w-10" aria-hidden="true" />
                <span>{t("take_photo")}</span>
              </button>
            )}

            <Link
              href="/voice-add"
              className={`flex min-h-14 w-full items-center justify-center gap-3 rounded-3xl bg-biru-lembut/60 px-6 text-lg font-medium text-teks ring-1 ring-teks/15 transition duration-150 hover:bg-biru-lembut active:scale-[0.97] ${FOCUS_RING}`}
            >
              <Mic className="h-7 w-7 text-biru-tua" aria-hidden="true" />
              {t("voice_add")}
            </Link>

            <Link
              href="/manual-add"
              className={`flex min-h-14 w-full items-center justify-center gap-3 rounded-3xl bg-biru-lembut/60 px-6 text-lg font-medium text-teks ring-1 ring-teks/15 transition duration-150 hover:bg-biru-lembut active:scale-[0.97] ${FOCUS_RING}`}
            >
              <Pencil className="h-7 w-7 text-biru-tua" aria-hidden="true" />
              {t("manual_add")}
            </Link>
          </div>

          <Link
            href="/list"
            className={`mt-4 flex min-h-12 w-full items-center justify-center rounded-2xl px-6 text-lg font-semibold text-teks underline-offset-4 transition duration-150 hover:underline active:scale-[0.97] ${FOCUS_RING}`}
          >
            {t("view_bills")}
          </Link>
        </section>

        {itemsLoading ? (
          <div
            className="section-in min-h-[11rem] animate-pulse space-y-3 rounded-3xl bg-white/60 p-6 ring-1 ring-biru/10"
            style={{ "--stagger": 2 } as React.CSSProperties}
            aria-hidden="true"
          >
            <div className="h-5 w-32 rounded-full bg-biru/25" />
            <div className="h-8 w-3/5 rounded-full bg-biru/25" />
            <div className="h-6 w-2/5 rounded-full bg-biru/25" />
          </div>
        ) : nextItem ? (
          <div
            className="section-in flex min-h-[11rem] items-start gap-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-biru/10"
            style={{ "--stagger": 2 } as React.CSSProperties}
          >
            <Calendar
              className="mt-1 h-8 w-8 shrink-0 text-biru-tua"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-1.5">
              <p className="type-label text-biru-tua">
                {t("next_bill")}
              </p>
              <p className="text-2xl font-semibold break-words text-teks">
                {nextItem.title}
              </p>
              {nextItem.amount !== null && nextItem.amount !== undefined && (
                <p className="text-xl font-semibold tabular-nums text-teks">
                  RM{nextItem.amount.toFixed(2)}
                </p>
              )}
              {nextItem.due_date && (
                <p className="text-base text-teks/80">
                  {formatMalayDate(nextItem.due_date, lang)}
                </p>
              )}
            </div>
          </div>
        ) : null}

        <section
          aria-labelledby="section-reminders"
          className="section-in rounded-3xl bg-biru-lembut/70 p-5 ring-1 ring-biru/20"
          style={{ "--stagger": 3 } as React.CSSProperties}
        >
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-biru-tua shadow-sm">
              <Bell className="h-7 w-7" aria-hidden="true" />
            </span>
            <h2
              id="section-reminders"
              className="text-xl font-bold tracking-tight text-teks"
            >
              {t("section_reminders")}
            </h2>
          </div>

          <Link
            href="/reminder-add"
            className={`press flex min-h-20 w-full items-center justify-center gap-4 rounded-3xl bg-biru-tua px-6 text-2xl font-semibold text-white shadow-lg shadow-biru-tua/30 transition duration-150 hover:bg-biru-tua/90 ${FOCUS_RING}`}
          >
            <Bell className="h-9 w-9" aria-hidden="true" />
            <span>{t("reminder_add")}</span>
          </Link>

          <Link
            href="/reminders"
            className={`mt-4 flex min-h-12 w-full items-center justify-center rounded-2xl px-6 text-lg font-semibold text-biru-tua underline-offset-4 transition duration-150 hover:underline active:scale-[0.97] ${FOCUS_RING}`}
          >
            {t("view_reminders")}
          </Link>
        </section>
      </div>

      {error && (
        <p className="rounded-2xl bg-amber-50 px-5 py-4 text-lg text-amber-900 ring-1 ring-amber-300">
          {error}
        </p>
      )}

      <PhotoSourceSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        onPick={handleSourcePick}
      />

      <InstallPrompt />
    </div>
  );
}

async function fileToPreviewDataUrl(
  file: File,
  maxDimension = 1024
): Promise<string> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(
      1,
      maxDimension / Math.max(bitmap.width, bitmap.height)
    );
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D not supported");
    context.drawImage(bitmap, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } catch {
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
}
