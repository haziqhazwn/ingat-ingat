"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Check,
  Loader2,
  Pencil,
  Square,
  TriangleAlert,
  Volume2,
  X,
  ZoomIn,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { enGB, ms } from "date-fns/locale";
import Button from "@/components/Button";
import InfoCard from "@/components/mum/InfoCard";
import { useToast } from "@/components/Toast";
import {
  getTempResultServerSnapshot,
  getTempResultSnapshot,
  parseTempResult,
  subscribeTempResults,
  updateTempResult,
} from "@/lib/temp-results";
import { guessCategory } from "@/lib/items";
import { useLanguage } from "@/lib/i18n";
import { buildLetterSpeechText } from "@/lib/speech";
import { useSpeech } from "@/lib/use-speech";
import { getErrorMessage } from "@/lib/utils/errors";
import type { AnalyzedLetter } from "@/lib/ai/analyze-letter";

type CorrectionDraft = {
  jenis: string;
  daripada: string;
  jumlah: string;
  tarikh_akhir: string;
};

const FOCUS_RING =
  "focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2";
const INPUT_STYLES =
  "h-16 w-full rounded-2xl border-2 border-biru-tua bg-white px-5 text-2xl focus:outline-none focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2";

function vibrate(ms: number | number[] = 10) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(ms);
  }
}

export default function ResultView({ tempId }: { tempId: string | null }) {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const getSnapshot = useCallback(() => getTempResultSnapshot(tempId), [tempId]);
  const raw = useSyncExternalStore(
    subscribeTempResults,
    getSnapshot,
    getTempResultServerSnapshot
  );
  const stored = useMemo(() => parseTempResult(raw), [raw]);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<CorrectionDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [photoZoom, setPhotoZoom] = useState(false);
  const speech = useSpeech();
  const { showToast } = useToast();
  const formRef = useRef<HTMLFormElement | null>(null);

  const letter = stored?.result ?? null;
  const photo = stored?.photo ?? null;

  useEffect(() => {
    if (!saved) return;
    const id = window.setTimeout(() => router.push("/list"), 1500);
    return () => window.clearTimeout(id);
  }, [saved, router]);

  useEffect(() => {
    if (!photoZoom) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPhotoZoom(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [photoZoom]);

  useEffect(() => {
    if (editing) {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [editing]);

  if (saved) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-16 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-hijau-tua text-white shadow-lg">
          <Check className="h-12 w-12" aria-hidden="true" />
        </div>
        <p className="text-3xl font-bold text-teks">{t("saved_success")}</p>
        <p className="text-xl text-teks/80">{t("going_to_list")}</p>
      </div>
    );
  }

  if (raw === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <p className="text-2xl text-teks/80">{t("loading")}</p>
      </div>
    );
  }

  if (!letter) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-8 py-16 text-center">
        <p className="text-2xl font-bold text-teks">{t("letter_not_found")}</p>
        <Link
          href="/"
          className={`inline-flex min-h-16 w-full max-w-xs items-center justify-center rounded-2xl bg-hijau-tua px-6 text-2xl font-bold text-white shadow-md shadow-hijau-tua/30 transition duration-150 hover:bg-hijau-tua/90 active:scale-[0.97] ${FOCUS_RING}`}
        >
          {t("retake_photo")}
        </Link>
      </div>
    );
  }

  function startEditing() {
    vibrate();
    setSaveError(null);
    setDraft({
      jenis: letter?.jenis ?? "",
      daripada: letter?.daripada ?? "",
      jumlah:
        letter?.jumlah !== null && letter?.jumlah !== undefined
          ? String(letter.jumlah)
          : "",
      tarikh_akhir: letter?.tarikh_akhir ?? "",
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setDraft(null);
  }

  function handleCorrectionSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !letter) return;

    const parsedJumlah =
      draft.jumlah.trim() === "" ? null : Number(draft.jumlah);
    const corrected: AnalyzedLetter = {
      ...letter,
      jenis: draft.jenis.trim() || null,
      daripada: draft.daripada.trim() || null,
      jumlah:
        parsedJumlah !== null && Number.isFinite(parsedJumlah)
          ? parsedJumlah
          : null,
      tarikh_akhir: draft.tarikh_akhir || null,
    };

    updateTempResult(tempId, corrected);
    setEditing(false);
    setDraft(null);
    showToast(t("correction_saved"));
  }

  async function handleSave() {
    if (!letter || saving || saved) return;
    vibrate();
    setSaveError(null);
    setSaving(true);

    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: letter.jenis || letter.daripada || t("untitled_letter"),
          category: guessCategory(letter.jenis),
          amount: letter.jumlah,
          due_date: letter.tarikh_akhir ?? null,
          image_data_url: photo,
          ai_explanation: letter,
          confidence: letter.keyakinan,
        }),
      });
      const data = (await res.json()) as { item?: unknown; error?: string };

      if (!res.ok || !data.item) {
        setSaveError(data.error ?? t("save_error"));
        return;
      }

      vibrate(50);
      setSaved(true);
    } catch (error) {
      setSaveError(getErrorMessage(error, t("save_error")));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="content-in flex flex-col gap-8 pb-8">
      <h1 className="text-3xl font-bold text-teks">{t("letter_summary")}</h1>

      {photo && (
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              vibrate();
              setPhotoZoom(true);
            }}
            aria-label={t("tap_to_zoom")}
            className={`block w-full overflow-hidden rounded-3xl bg-white ring-1 ring-biru/20 transition duration-150 active:scale-[0.98] ${FOCUS_RING}`}
          >
            <img
              src={photo}
              alt={t("photo_alt")}
              className="max-h-72 w-full object-contain"
            />
          </button>
          <span className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-2 rounded-full bg-teks/80 px-4 py-2 text-sm font-semibold text-white shadow-sm">
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
            {t("tap_to_zoom")}
          </span>
        </div>
      )}

      {letter.keyakinan === "rendah" && (
        <div className="flex items-center gap-3 rounded-2xl bg-amber-50 px-5 py-4 text-xl font-medium text-amber-900 ring-1 ring-amber-300">
          <TriangleAlert className="h-7 w-7 shrink-0" aria-hidden="true" />
          {t("check_original")}
        </div>
      )}

      <div className="space-y-4">
        <div className="rounded-3xl bg-white p-6 ring-1 ring-biru/10">
          <p className="text-lg font-semibold text-biru-tua">{t("amount")}</p>
          <p className="mt-1 text-4xl font-bold text-teks">
            {letter.jumlah !== null && letter.jumlah !== undefined
              ? `RM${letter.jumlah.toFixed(2)}`
              : t("amount_not_stated")}
          </p>
          {letter.tarikh_akhir && (
            <div className="mt-4 flex items-center gap-3 border-t border-biru/10 pt-4">
              <Calendar
                className="h-8 w-8 shrink-0 text-biru-tua"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-lg font-semibold text-biru-tua">
                  {t("due_date")}
                </p>
                <p className="text-xl font-bold text-teks">
                  {formatTarikh(letter.tarikh_akhir, lang)}
                </p>
              </div>
            </div>
          )}
        </div>

        {letter.apa_perlu_buat.length > 0 && (
          <div className="rounded-3xl bg-white p-6 ring-1 ring-biru/10">
            <p className="text-lg font-semibold text-biru-tua">
              {t("what_to_do")}
            </p>
            <ol className="mt-3 list-decimal space-y-2 pl-6 text-2xl font-medium text-teks">
              {letter.apa_perlu_buat.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        )}

        {letter.penjelasan_ringkas && (
          <div className="rounded-3xl bg-biru-lembut p-6">
            <p className="text-lg font-semibold text-biru-tua">
              {t("explanation")}
            </p>
            <p className="mt-2 text-2xl font-medium text-teks">
              {letter.penjelasan_ringkas}
            </p>
          </div>
        )}

        {letter.jenis && <InfoCard label={t("bill_type")} value={letter.jenis} />}
        {letter.daripada && (
          <InfoCard label={t("from")} value={letter.daripada} />
        )}

        {letter.tidak_pasti && (
          <div className="rounded-3xl bg-white p-6 ring-1 ring-amber-200">
            <p className="text-lg font-semibold text-amber-700">{t("unsure")}</p>
            <p className="mt-2 text-xl text-teks">{letter.tidak_pasti}</p>
          </div>
        )}
      </div>

      {editing && draft ? (
        <form
          ref={formRef}
          onSubmit={handleCorrectionSubmit}
          className="space-y-6 rounded-3xl bg-white p-6 ring-1 ring-biru/10"
        >
          <div className="space-y-2">
            <label
              htmlFor="jenis"
              className="block text-lg font-semibold text-teks"
            >
              {t("bill_type")}
            </label>
            <input
              id="jenis"
              type="text"
              value={draft.jenis}
              onChange={(event) =>
                setDraft({ ...draft, jenis: event.target.value })
              }
              className={INPUT_STYLES}
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="daripada"
              className="block text-lg font-semibold text-teks"
            >
              {t("from")}
            </label>
            <input
              id="daripada"
              type="text"
              value={draft.daripada}
              onChange={(event) =>
                setDraft({ ...draft, daripada: event.target.value })
              }
              className={INPUT_STYLES}
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="jumlah"
              className="block text-lg font-semibold text-teks"
            >
              {t("amount_rm")}
            </label>
            <input
              id="jumlah"
              type="number"
              step="0.01"
              inputMode="decimal"
              value={draft.jumlah}
              onChange={(event) =>
                setDraft({ ...draft, jumlah: event.target.value })
              }
              className={INPUT_STYLES}
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="tarikh_akhir"
              className="block text-lg font-semibold text-teks"
            >
              {t("due_date")}
            </label>
            <input
              id="tarikh_akhir"
              type="date"
              value={draft.tarikh_akhir}
              onChange={(event) =>
                setDraft({ ...draft, tarikh_akhir: event.target.value })
              }
              className={INPUT_STYLES}
            />
          </div>

          <div className="space-y-4">
            <Button type="submit" variant="success" size="lg">
              <Check className="h-7 w-7" aria-hidden="true" />
              {t("save_correction")}
            </Button>
            <Button
              type="button"
              variant="soft"
              size="lg"
              onClick={cancelEditing}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : null}

      {speech.error && (
        <p className="rounded-2xl bg-amber-50 px-5 py-4 text-lg text-amber-900 ring-1 ring-amber-300">
          {speech.error}
        </p>
      )}

      {saveError && (
        <p className="rounded-2xl bg-amber-50 px-5 py-4 text-lg text-amber-900 ring-1 ring-amber-300">
          {saveError}
        </p>
      )}

      <p className="text-center text-base text-teks/80">{t("verify_note")}</p>

      <div className="text-center">
        <Link
          href="/"
          className={`inline-block rounded-2xl px-6 py-3 text-xl font-semibold text-teks underline-offset-4 transition duration-150 hover:underline active:scale-[0.97] ${FOCUS_RING}`}
        >
          {t("back_home")}
        </Link>
      </div>

      {!editing && (
        <div className="sticky bottom-0 z-10 -mx-4 space-y-3 border-t border-biru/20 bg-krim/95 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur">
          <Button
            variant={speech.state === "idle" ? "soft" : "primary"}
            size="lg"
            aria-live="polite"
            onClick={() => {
              vibrate();
              if (speech.state === "idle" && letter) {
                speech.speak(buildLetterSpeechText(letter, lang), null, lang);
              } else {
                speech.stop();
              }
            }}
          >
            {speech.state === "loading" ? (
              <>
                <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
                {t("reading")}
              </>
            ) : speech.state === "speaking" ? (
              <>
                <Square className="playing-pulse h-6 w-6" aria-hidden="true" />
                {t("stop")}
              </>
            ) : (
              <>
                <Volume2 className="h-7 w-7" aria-hidden="true" />
                {t("listen")}
              </>
            )}
          </Button>
          <Button
            variant="success"
            size="lg"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? (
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
          <Button variant="ghost" size="lg" onClick={startEditing}>
            <Pencil className="h-6 w-6" aria-hidden="true" />
            {t("wrong_fix")}
          </Button>
        </div>
      )}

      {photoZoom && photo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("photo_alt")}
          onClick={() => setPhotoZoom(false)}
          className="paid-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        >
          <button
            type="button"
            onClick={() => setPhotoZoom(false)}
            aria-label={t("close_photo")}
            className={`absolute right-4 top-4 flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/90 text-teks shadow-md transition duration-150 active:scale-[0.97] ${FOCUS_RING}`}
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
          <img
            src={photo}
            alt={t("photo_alt")}
            className="zoom-image max-h-full max-w-full object-contain"
          />
        </div>
      )}
    </div>
  );
}

function formatTarikh(tarikh: string, lang: "bm" | "en"): string {
  try {
    return format(parseISO(tarikh), "EEEE, d MMMM yyyy", {
      locale: lang === "en" ? enGB : ms,
    });
  } catch {
    return tarikh;
  }
}
