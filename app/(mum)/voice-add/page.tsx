"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Mic, Pencil, Square, X } from "lucide-react";
import Button from "@/components/Button";
import { categoryLabel, ITEM_CATEGORIES } from "@/lib/items";
import { useLanguage } from "@/lib/i18n";
import { formatMalayDate } from "@/lib/utils/dates";
import { getErrorMessage } from "@/lib/utils/errors";
import {
  isSpeechRecognitionSupported,
  listenForMalaySpeech,
  type MalaySpeechController,
} from "@/lib/ai/speech-recognition";
import type { VoiceItemDraft } from "@/lib/ai/voice";
import type { ItemCategory } from "@/lib/supabase/types";

type Phase = "idle" | "listening" | "analyzing" | "confirm" | "saving" | "saved";

type EditDraft = {
  title: string;
  category: ItemCategory;
  jumlah: string;
  tarikh_akhir: string;
  kitaran: string;
};

export default function VoiceAddPage() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const [phase, setPhase] = useState<Phase>("idle");
  const [transcript, setTranscript] = useState("");
  const [draft, setDraft] = useState<VoiceItemDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const listeningRef = useRef<MalaySpeechController | null>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flowEpochRef = useRef(0);

  function resetFlow() {
    flowEpochRef.current += 1;
    listeningRef.current?.stop();
    if (savedTimerRef.current) {
      clearTimeout(savedTimerRef.current);
      savedTimerRef.current = null;
    }
    setPhase("idle");
    setTranscript("");
    setDraft(null);
    setError(null);
    setEditing(false);
    setEditDraft(null);
  }

  useLayoutEffect(() => {
    return () => resetFlow();
  }, []);

  function startListening() {
    setError(null);
    setDraft(null);
    setTranscript("");
    setEditing(false);
    setEditDraft(null);

    if (!isSpeechRecognitionSupported()) {
      setError(t("voice_unsupported"));
      return;
    }

    setPhase("listening");
    const epoch = flowEpochRef.current;
    const controller = listenForMalaySpeech();
    listeningRef.current = controller;

    controller.result
      .then((text) => {
        if (epoch !== flowEpochRef.current) return;
        void processTranscript(text);
      })
      .catch((listenError: Error) => {
        if (epoch !== flowEpochRef.current) return;
        setError(listenError.message);
        setPhase("idle");
      })
      .finally(() => {
        listeningRef.current = null;
      });
  }

  function stopListening() {
    listeningRef.current?.stop();
  }

  async function processTranscript(text: string) {
    const epoch = flowEpochRef.current;
    setTranscript(text);
    setPhase("analyzing");

    try {
      const res = await fetch("/api/analyze-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = (await res.json()) as VoiceItemDraft | { error: string };

      if (epoch !== flowEpochRef.current) return;

      if (!res.ok || "error" in data) {
        setError(
          "error" in data
            ? data.error
            : t("voice_error")
        );
        setPhase("idle");
        return;
      }

      setDraft(data);
      setPhase("confirm");
    } catch (error) {
      if (epoch !== flowEpochRef.current) return;
      setError(
        getErrorMessage(error, t("voice_error"))
      );
      setPhase("idle");
    }
  }

  function startEditing() {
    if (!draft) return;
    setEditDraft({
      title: draft.title ?? "",
      category: draft.category,
      jumlah: draft.amount !== null ? String(draft.amount) : "",
      tarikh_akhir: draft.due_date ?? "",
      kitaran: draft.recurrence ?? "",
    });
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setEditDraft(null);
  }

  function handleCorrectionSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editDraft || !draft) return;

    const parsedJumlah =
      editDraft.jumlah.trim() === "" ? null : Number(editDraft.jumlah);
    setDraft({
      title: editDraft.title.trim() || null,
      category: editDraft.category,
      amount:
        parsedJumlah !== null && Number.isFinite(parsedJumlah)
          ? parsedJumlah
          : null,
      due_date: editDraft.tarikh_akhir || null,
      recurrence: editDraft.kitaran.trim() || null,
    });
    setEditing(false);
    setEditDraft(null);
  }

  async function saveItem() {
    if (!draft) return;
    setPhase("saving");
    setError(null);
    const epoch = flowEpochRef.current;

    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title ?? t("reminder_title_fallback"),
          category: draft.category,
          amount: draft.amount,
          due_date: draft.due_date,
          recurrence: draft.recurrence,
          ai_explanation: { source: "voice", text: transcript, draft },
        }),
      });
      const data = (await res.json()) as { item?: unknown; error?: string };

      if (epoch !== flowEpochRef.current) return;

      if (!res.ok || !data.item) {
        setError(data.error ?? t("save_error"));
        setPhase("confirm");
        return;
      }

      setPhase("saved");
      savedTimerRef.current = setTimeout(() => router.push("/list"), 1500);
    } catch (error) {
      if (epoch !== flowEpochRef.current) return;
      setError(getErrorMessage(error, t("save_error")));
      setPhase("confirm");
    }
  }

  if (phase === "saved") {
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

  if ((phase === "confirm" || phase === "saving") && draft) {
    return (
      <div className="content-in flex flex-col gap-8 py-2 pb-8">
        <h1 className="text-3xl font-bold tracking-tight text-teks">
          {t("heard_check_title")}
        </h1>

        {transcript && (
          <div className="space-y-4 rounded-3xl bg-biru-lembut p-6">
            <div>
              <p className="type-label text-biru-tua">
                {t("you_said")}
              </p>
              <p className="mt-2 text-xl text-teks">
                &quot;{transcript}&quot;
              </p>
            </div>
            <Button variant="ghost" size="md" onClick={startListening}>
              <Mic className="h-5 w-5" aria-hidden="true" />
              {t("try_again")}
            </Button>
          </div>
        )}

        <div className="space-y-5 rounded-2xl border-2 border-biru/30 bg-white p-6 shadow-sm">
          <div>
            <p className="type-label text-biru-tua">
              {t("title")}
            </p>
            <p className="mt-1 text-2xl font-semibold text-teks">
              {draft.title ?? t("reminder_title_fallback")}
            </p>
          </div>

          <div className="border-t border-biru/10 pt-5">
            <p className="type-label text-biru-tua">
              {t("amount")}
            </p>
            <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums text-teks">
              {draft.amount !== null
                ? `RM${draft.amount.toFixed(2)}`
                : t("no_amount")}
            </p>
          </div>

          <div className="space-y-4 border-t border-biru/10 pt-5">
            <div>
              <p className="type-label text-biru-tua">
                {t("category")}
              </p>
              <p className="mt-0.5 text-xl font-semibold text-teks">
                {categoryLabel(draft.category, lang)}
              </p>
            </div>
            <div>
              <p className="type-label text-biru-tua">
                {t("due_date")}
              </p>
              <p className="mt-0.5 text-xl font-semibold text-teks">
                {draft.due_date
                  ? formatMalayDate(draft.due_date, lang)
                  : t("none_value")}
              </p>
            </div>
            <div>
              <p className="type-label text-biru-tua">
                {t("recurrence")}
              </p>
              <p className="mt-0.5 text-xl font-semibold text-teks">
                {draft.recurrence ?? t("none_value")}
              </p>
            </div>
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

        {editing && editDraft ? (
          <form
            onSubmit={handleCorrectionSubmit}
            className="space-y-6 rounded-2xl border-2 border-biru/30 bg-white p-6 shadow-sm"
          >
            <div className="space-y-2">
              <label
                htmlFor="edit-title"
                className="type-label block text-teks"
              >
                {t("title")}
              </label>
              <input
                id="edit-title"
                type="text"
                value={editDraft.title}
                onChange={(event) =>
                  setEditDraft({ ...editDraft, title: event.target.value })
                }
                className="h-16 w-full rounded-2xl border-2 border-biru-tua bg-white px-5 text-2xl focus:border-utama focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="edit-category"
                className="type-label block text-teks"
              >
                {t("category")}
              </label>
              <select
                id="edit-category"
                value={editDraft.category}
                onChange={(event) =>
                  setEditDraft({
                    ...editDraft,
                    category: event.target.value as ItemCategory,
                  })
                }
                className="h-16 w-full rounded-2xl border-2 border-biru-tua bg-white px-5 text-2xl focus:border-utama focus:outline-none"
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
                htmlFor="edit-jumlah"
                className="type-label block text-teks"
              >
                {t("amount_rm")}
              </label>
              <input
                id="edit-jumlah"
                type="number"
                step="0.01"
                inputMode="decimal"
                value={editDraft.jumlah}
                onChange={(event) =>
                  setEditDraft({ ...editDraft, jumlah: event.target.value })
                }
                className="h-16 w-full rounded-2xl border-2 border-biru-tua bg-white px-5 text-2xl focus:border-utama focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="edit-tarikh"
                className="type-label block text-teks"
              >
                {t("due_date")}
              </label>
              <input
                id="edit-tarikh"
                type="date"
                value={editDraft.tarikh_akhir}
                onChange={(event) =>
                  setEditDraft({
                    ...editDraft,
                    tarikh_akhir: event.target.value,
                  })
                }
                className="h-16 w-full rounded-2xl border-2 border-biru-tua bg-white px-5 text-2xl focus:border-utama focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="edit-kitaran"
                className="type-label block text-teks"
              >
                {t("recurrence")}
              </label>
              <input
                id="edit-kitaran"
                type="text"
                value={editDraft.kitaran}
                onChange={(event) =>
                  setEditDraft({ ...editDraft, kitaran: event.target.value })
                }
                className="h-16 w-full rounded-2xl border-2 border-biru-tua bg-white px-5 text-2xl focus:border-utama focus:outline-none"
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
        ) : (
          <>
            <p className="text-center text-base font-medium text-teks/80">
              {t("voice_verify_note")}
            </p>
            <div className="sticky bottom-0 z-10 -mx-4 space-y-3 border-t border-biru/20 bg-krim/95 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur">
              <Button
                variant="success"
                size="lg"
                onClick={saveItem}
                disabled={phase === "saving"}
              >
                {phase === "saving" ? (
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
                    {t("save")}
                  </>
                )}
              </Button>
              <Button variant="soft" size="lg" onClick={startEditing}>
                <Pencil className="h-6 w-6" aria-hidden="true" />
                {t("wrong_fix")}
              </Button>
              <Button
                variant="ghost"
                size="lg"
                onClick={() => router.push("/")}
              >
                <X className="h-6 w-6" aria-hidden="true" />
                {t("discard")}
              </Button>
            </div>
          </>
        )}

        <div className="pb-4 text-center">
          <Link
            href="/"
            className="inline-block rounded-2xl px-6 py-3 text-xl font-semibold text-biru-tua underline-offset-4 hover:underline"
          >
            {t("back_home")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="content-in flex flex-1 flex-col gap-8 py-4 pb-8">
      <h1 className="text-3xl font-bold tracking-tight text-teks">{t("voice_add")}</h1>

      <div className="space-y-3 rounded-3xl bg-biru-lembut p-6 text-center">
        <p className="type-label text-biru-tua">{t("example")}</p>
        <p className="text-2xl font-semibold text-biru-tua">
          &quot;Duit kutu 200 setiap 5 haribulan&quot;
        </p>
        <p className="text-xl text-teks/80">
          &quot;Derma masjid setiap Jumaat&quot;
        </p>
      </div>

      {error && (
        <p className="rounded-2xl bg-amber-50 px-5 py-4 text-lg text-amber-900 ring-1 ring-amber-300">
          {error}
        </p>
      )}

      {phase === "listening" ? (
        <div className="space-y-4">
          <div className="flex min-h-24 w-full items-center justify-center gap-4 rounded-3xl bg-biru-lembut px-6">
            <span className="flex h-12 w-12 animate-pulse items-center justify-center rounded-full bg-utama text-white">
              <Mic className="h-7 w-7" aria-hidden="true" />
            </span>
            <p className="text-2xl font-semibold text-utama">
              {t("listening")}
            </p>
          </div>
          <Button variant="soft" size="lg" onClick={stopListening}>
            <Square className="h-7 w-7 fill-current" aria-hidden="true" />
            {t("stop")}
          </Button>
        </div>
      ) : phase === "analyzing" ? (
        <div className="flex min-h-24 w-full items-center justify-center gap-4 rounded-3xl bg-biru-lembut px-6">
          <Loader2 className="h-8 w-8 animate-spin text-utama" aria-hidden="true" />
          <p className="text-2xl font-semibold text-utama">{t("processing")}</p>
        </div>
      ) : (
        <button
          type="button"
          onClick={startListening}
          className="flex min-h-24 w-full items-center justify-center gap-4 rounded-3xl bg-utama px-6 text-2xl font-semibold text-white shadow-lg shadow-utama/30 transition-colors hover:bg-utama/90 active:scale-[0.98]"
        >
          <Mic className="h-10 w-10" aria-hidden="true" />
          {t("tap_to_speak")}
        </button>
      )}

      {phase === "idle" && (
        <div className="mt-auto pb-4 text-center">
          <Link
            href="/"
            className="inline-block rounded-2xl px-6 py-3 text-xl font-semibold text-biru-tua underline-offset-4 hover:underline"
          >
            {t("back_home")}
          </Link>
        </div>
      )}
    </div>
  );
}
