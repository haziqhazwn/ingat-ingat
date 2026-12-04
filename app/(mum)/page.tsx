"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Loader2 } from "lucide-react";
import InstallPrompt from "@/components/mum/InstallPrompt";
import Onboarding from "@/components/mum/Onboarding";
import { saveTempResult } from "@/lib/temp-results";
import { formatMalayDate } from "@/lib/utils/dates";
import { getErrorMessage } from "@/lib/utils/errors";
import type { AnalyzedLetter } from "@/lib/ai/analyze-letter";
import type { Item } from "@/lib/supabase/types";

type AnalyzeResponse = AnalyzedLetter | { error: string };

type MumTelegramStatus = {
  connected: boolean;
  link: string | null;
};

const FALLBACK_ERROR = "Tidak dapat baca surat ini. Sila cuba gambar yang lebih jelas.";

export default function MumHomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextItem, setNextItem] = useState<Item | null>(null);
  const [makTelegram, setMakTelegram] = useState<MumTelegramStatus | null>(null);
  const [showMakLink, setShowMakLink] = useState(false);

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
      });
    fetch("/api/telegram/mum-link")
      .then((res) => res.json())
      .then((data: MumTelegramStatus) => {
        if (!cancelled) setMakTelegram(data);
      })
      .catch(() => {
        if (!cancelled) setMakTelegram(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file) return;

    setAnalyzing(true);
    setError(null);

    try {
      const preview = await fileToPreviewDataUrl(file);
      const formData = new FormData();
      formData.append("image", file);

      const res = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as AnalyzeResponse;

      if (!res.ok || "error" in data) {
        setError("error" in data ? data.error : FALLBACK_ERROR);
        return;
      }

      const tempId = saveTempResult(preview, data);
      router.push(`/result?id=${tempId}`);
    } catch (error) {
      setError(getErrorMessage(error, FALLBACK_ERROR));
    } finally {
      setAnalyzing(false);
      event.target.value = "";
    }
  }

  const nextItemDetails = [
    nextItem?.amount !== null && nextItem?.amount !== undefined
      ? `RM${nextItem.amount.toFixed(2)}`
      : null,
    nextItem?.due_date ? formatMalayDate(nextItem.due_date) : null,
  ].filter((part): part is string => part !== null);

  return (
    <div className="flex flex-1 flex-col gap-10 py-6">
      <Onboarding />

      <div className="space-y-3 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-teks sm:text-5xl">
          Ingat-Ingat
        </h1>
        <p className="text-xl text-teks/70 sm:text-2xl">
          Ingat-ingat lupa? Selesai.
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        disabled={analyzing}
        onChange={handleFileChange}
      />

      <div className="space-y-4">
        {analyzing ? (
          <div className="flex min-h-24 w-full items-center justify-center gap-4 rounded-3xl bg-hijau-lembut text-2xl font-bold text-hijau">
            <Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" />
            Sedang membaca surat...
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-24 w-full items-center justify-center gap-4 rounded-3xl bg-hijau px-6 text-2xl font-bold text-white shadow-lg shadow-hijau/30 transition-colors hover:bg-hijau/90 active:scale-[0.98]"
          >
            <Camera className="h-10 w-10" aria-hidden="true" />
            Ambil Gambar
          </button>
        )}

        <Link
          href="/voice-add"
          className="flex min-h-16 w-full items-center justify-center gap-3 rounded-3xl bg-utama px-6 text-xl font-bold text-white shadow-md shadow-utama/30 transition-colors hover:bg-utama/90 active:scale-[0.98]"
        >
          🎤 Tambah secara suara
        </Link>

        {error && (
          <p className="rounded-2xl bg-amber-50 px-5 py-4 text-lg text-amber-900 ring-1 ring-amber-300">
            {error}
          </p>
        )}

        <InstallPrompt />
      </div>

      {nextItem && (
        <div className="space-y-2 rounded-3xl bg-biru-lembut p-6">
          <p className="text-lg font-semibold text-biru">Bil seterusnya</p>
          <p className="text-2xl font-bold text-teks">{nextItem.title}</p>
          {nextItemDetails.length > 0 && (
            <p className="text-xl text-teks/80">
              {nextItemDetails.join(" — ")}
            </p>
          )}
        </div>
      )}

      <div className="mt-auto space-y-3 pb-4 text-center">
        <Link
          href="/list"
          className="inline-block rounded-2xl px-6 py-4 text-xl font-semibold text-utama underline-offset-4 hover:underline"
        >
          Lihat senarai bil
        </Link>

        {makTelegram !== null && !makTelegram.connected && (
          <div className="space-y-2 pt-2">
            {showMakLink && makTelegram.link ? (
              <>
                <a
                  href={makTelegram.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block rounded-2xl bg-utama px-6 py-3 text-base font-bold text-white shadow-md transition-colors hover:bg-biru"
                >
                  Buka Telegram
                </a>
                <p className="text-sm text-teks/70">
                  Tekan link ini untuk buka Telegram, kemudian tekan Start.
                </p>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setShowMakLink(true)}
                className="text-sm font-semibold text-teks/60 underline-offset-4 hover:text-utama hover:underline"
              >
                Sambung Telegram untuk Mak
              </button>
            )}
          </div>
        )}
      </div>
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
