"use client";

import {
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, TriangleAlert } from "lucide-react";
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
import { categoryLabel, ITEM_CATEGORIES, guessCategory } from "@/lib/items";
import { useLanguage } from "@/lib/i18n";
import { buildLetterSpeechText } from "@/lib/speech";
import { useSpeech } from "@/lib/use-speech";
import { getErrorMessage } from "@/lib/utils/errors";
import type { AnalyzedLetter } from "@/lib/ai/analyze-letter";
import type { ItemCategory } from "@/lib/supabase/types";

type CorrectionDraft = {
  jenis: string;
  jumlah: string;
  tarikh_akhir: string;
};

type SaveDraft = {
  title: string;
  category: ItemCategory;
  jumlah: string;
  tarikh_akhir: string;
};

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
  const [saveDraft, setSaveDraft] = useState<SaveDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const speech = useSpeech();
  const { showToast } = useToast();

  const letter = stored?.result ?? null;

  if (saved) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-16 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-hijau text-white shadow-lg">
          <Check className="h-12 w-12" aria-hidden="true" />
        </div>
        <p className="text-3xl font-bold text-teks">{t("saved_success")}</p>
        <p className="text-xl text-teks/70">{t("going_to_list")}</p>
      </div>
    );
  }

  if (raw === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <p className="text-2xl text-teks/70">{t("loading")}</p>
      </div>
    );
  }

  if (!letter) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-8 py-16 text-center">
        <p className="text-2xl font-bold text-teks">{t("letter_not_found")}</p>
        <Link
          href="/"
          className="inline-flex min-h-16 w-full max-w-xs items-center justify-center rounded-2xl bg-hijau px-6 text-2xl font-bold text-white shadow-md"
        >
          {t("retake_photo")}
        </Link>
      </div>
    );
  }

  function startEditing() {
    setSaveDraft(null);
    setDraft({
      jenis: letter?.jenis ?? "",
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

  function startSaving() {
    setEditing(false);
    setDraft(null);
    setSaveError(null);
    setSaveDraft({
      title: letter?.jenis ?? letter?.daripada ?? "",
      category: guessCategory(letter?.jenis),
      jumlah:
        letter?.jumlah !== null && letter?.jumlah !== undefined
          ? String(letter.jumlah)
          : "",
      tarikh_akhir: letter?.tarikh_akhir ?? "",
    });
  }

  function cancelSaving() {
    setSaveDraft(null);
    setSaveError(null);
  }

  function handleCorrectionSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !letter) return;

    const parsedJumlah =
      draft.jumlah.trim() === "" ? null : Number(draft.jumlah);
    const corrected: AnalyzedLetter = {
      ...letter,
      jenis: draft.jenis.trim() || null,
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

  async function handleSaveSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!saveDraft || !letter) return;

    setSaving(true);
    setSaveError(null);

    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: saveDraft.title.trim() || letter.jenis || letter.daripada,
          category: saveDraft.category,
          amount:
            saveDraft.jumlah.trim() === ""
              ? null
              : Number(saveDraft.jumlah),
          due_date: saveDraft.tarikh_akhir || null,
          image_data_url: stored?.photo ?? null,
          ai_explanation: letter,
          confidence: letter.keyakinan,
        }),
      });
      const data = (await res.json()) as { item?: unknown; error?: string };

      if (!res.ok || !data.item) {
        setSaveError(data.error ?? t("save_error"));
        return;
      }

      setSaved(true);
      setTimeout(() => router.push("/list"), 1500);
    } catch (error) {
      setSaveError(getErrorMessage(error, t("save_error")));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-8 py-2 pb-8">
      <h1 className="text-3xl font-bold text-teks">{t("letter_summary")}</h1>

      {stored?.photo && (
        <img
          src={stored.photo}
          alt={t("letter_summary")}
          className="max-h-72 w-full rounded-3xl bg-white object-contain ring-1 ring-biru/20"
        />
      )}

      {letter.keyakinan === "rendah" && (
        <div className="flex items-center gap-3 rounded-2xl bg-amber-50 px-5 py-4 text-xl font-medium text-amber-900 ring-1 ring-amber-300">
          <TriangleAlert className="h-7 w-7 shrink-0" aria-hidden="true" />
          {t("check_original")}
        </div>
      )}

      <div className="space-y-4">
        <InfoCard label={t("bill_type")} value={letter.jenis} />
        <InfoCard label={t("from")} value={letter.daripada} />
        <InfoCard
          label={t("amount")}
          value={letter.jumlah !== null ? `RM${letter.jumlah.toFixed(2)}` : null}
        />
        <InfoCard
          label={t("due_date")}
          value={
            letter.tarikh_akhir
              ? formatTarikh(letter.tarikh_akhir, lang)
              : null
          }
        />

        {letter.apa_perlu_buat.length > 0 && (
          <div className="rounded-3xl bg-white p-6 ring-1 ring-biru/10">
            <p className="text-lg font-semibold text-biru">{t("what_to_do")}</p>
            <ol className="mt-3 list-decimal space-y-2 pl-6 text-2xl font-medium text-teks">
              {letter.apa_perlu_buat.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        )}

        {letter.penjelasan_ringkas && (
          <div className="rounded-3xl bg-biru-lembut p-6">
            <p className="text-lg font-semibold text-biru">{t("explanation")}</p>
            <p className="mt-2 text-2xl font-medium text-teks">
              {letter.penjelasan_ringkas}
            </p>
          </div>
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
              className="h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none"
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
              className="h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none"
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
              className="h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none"
            />
          </div>

          <div className="space-y-4">
            <Button type="submit" variant="success" size="lg">
              💾 {t("save_correction")}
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
      ) : saveDraft ? (
        <form
          onSubmit={handleSaveSubmit}
          className="space-y-6 rounded-3xl bg-white p-6 ring-1 ring-biru/10"
        >
          <p className="text-2xl font-bold text-teks">
            {t("check_before_save")}
          </p>

          <div className="space-y-2">
            <label
              htmlFor="save-title"
              className="block text-lg font-semibold text-teks"
            >
              {t("title")}
            </label>
            <input
              id="save-title"
              type="text"
              value={saveDraft.title}
              onChange={(event) =>
                setSaveDraft({ ...saveDraft, title: event.target.value })
              }
              className="h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="save-category"
              className="block text-lg font-semibold text-teks"
            >
              {t("category")}
            </label>
            <select
              id="save-category"
              value={saveDraft.category}
              onChange={(event) =>
                setSaveDraft({
                  ...saveDraft,
                  category: event.target.value as ItemCategory,
                })
              }
              className="h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none"
            >
              {ITEM_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {categoryLabel(category, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="save-jumlah"
              className="block text-lg font-semibold text-teks"
            >
              {t("amount_rm")}
            </label>
            <input
              id="save-jumlah"
              type="number"
              step="0.01"
              inputMode="decimal"
              value={saveDraft.jumlah}
              onChange={(event) =>
                setSaveDraft({ ...saveDraft, jumlah: event.target.value })
              }
              className="h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="save-tarikh"
              className="block text-lg font-semibold text-teks"
            >
              {t("due_date")}
            </label>
            <input
              id="save-tarikh"
              type="date"
              value={saveDraft.tarikh_akhir}
              onChange={(event) =>
                setSaveDraft({ ...saveDraft, tarikh_akhir: event.target.value })
              }
              className="h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none"
            />
          </div>

          {saveError && (
            <p className="rounded-2xl bg-amber-50 px-5 py-4 text-lg text-amber-900 ring-1 ring-amber-300">
              {saveError}
            </p>
          )}

          <div className="space-y-4">
            <Button type="submit" variant="success" size="lg" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
                  {t("saving")}
                </>
              ) : (
                `💾 ${t("save")}`
              )}
            </Button>
            <Button
              type="button"
              variant="soft"
              size="lg"
              onClick={cancelSaving}
              disabled={saving}
            >
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <Button
            variant={speech.state === "idle" ? "soft" : "primary"}
            size="lg"
            onClick={() => {
              if (speech.state === "idle" && letter) {
                speech.speak(buildLetterSpeechText(letter));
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
              t("stop")
            ) : (
              `🔊 ${t("listen")}`
            )}
          </Button>
          <Button variant="success" size="lg" onClick={startSaving}>
            💾 {t("save")}
          </Button>
          <Button variant="soft" size="lg" onClick={startEditing}>
            {t("wrong_fix")}
          </Button>
        </div>
      )}

      {speech.error && (
        <p className="rounded-2xl bg-amber-50 px-5 py-4 text-center text-lg text-amber-900 ring-1 ring-amber-300">
          {speech.error}
        </p>
      )}

      <p className="px-4 pb-2 text-center text-base text-teks/60">
        {t("verify_note")}
      </p>

      <div className="pb-4 text-center">
        <Link
          href="/"
          className="inline-block rounded-2xl px-6 py-3 text-xl font-semibold text-utama underline-offset-4 hover:underline"
        >
          {t("back_home")}
        </Link>
      </div>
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
