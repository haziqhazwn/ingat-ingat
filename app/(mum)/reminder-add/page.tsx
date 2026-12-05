"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Check,
  Keyboard,
  Loader2,
  Mic,
  Pencil,
  Square,
  X,
} from "lucide-react";
import Button from "@/components/Button";
import { useLanguage } from "@/lib/i18n";
import { formatMalayDate } from "@/lib/utils/dates";
import { getErrorMessage } from "@/lib/utils/errors";
import {
  isSpeechRecognitionSupported,
  listenForMalaySpeech,
  type MalaySpeechController,
} from "@/lib/ai/speech-recognition";
import type { ReminderVoiceDraft } from "@/lib/ai/reminder-voice";

type Mode = "choose" | "manual" | "voice";
type VoicePhase = "idle" | "listening" | "analyzing" | "confirm";

const FOCUS_RING =
  "focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2";

const INPUT_STYLES =
  "h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none";

export default function ReminderAddPage() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const [mode, setMode] = useState<Mode>("choose");
  const [voicePhase, setVoicePhase] = useState<VoicePhase>("idle");
  const [transcript, setTranscript] = useState("");
  const [draft, setDraft] = useState<ReminderVoiceDraft | null>(null);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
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
    setMode("choose");
    setVoicePhase("idle");
    setTranscript("");
    setDraft(null);
    setEditing(false);
    setEditTitle("");
    setEditDate("");
    setTitle("");
    setDate("");
    setBusy(false);
    setError(null);
    setSaved(false);
  }

  useLayoutEffect(() => {
    return () => resetFlow();
  }, []);

  function startListening() {
    setError(null);
    setDraft(null);
    setTranscript("");
    setEditing(false);

    if (!isSpeechRecognitionSupported()) {
      setError(t("voice_unsupported"));
      return;
    }

    setVoicePhase("listening");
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
        setVoicePhase("idle");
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
    setVoicePhase("analyzing");

    try {
      const res = await fetch("/api/analyze-reminder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = (await res.json()) as ReminderVoiceDraft | { error: string };

      if (epoch !== flowEpochRef.current) return;

      if (!res.ok || "error" in data) {
        setError("error" in data ? data.error : t("voice_error"));
        setVoicePhase("idle");
        return;
      }

      setDraft(data);
      setEditTitle(data.title ?? "");
      setEditDate(data.date ?? "");
      setVoicePhase("confirm");
    } catch (error) {
      if (epoch !== flowEpochRef.current) return;
      setError(getErrorMessage(error, t("voice_error")));
      setVoicePhase("idle");
    }
  }

  function startEditing() {
    if (!draft) return;
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  function handleCorrectionSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    setDraft({
      title: editTitle.trim() || null,
      date: editDate || null,
    });
    setEditing(false);
  }

  async function saveReminder(nextTitle: string, nextDate: string) {
    const trimmedTitle = nextTitle.trim();
    if (trimmedTitle === "" || nextDate === "") {
      return;
    }

    setBusy(true);
    setError(null);
    const epoch = flowEpochRef.current;

    try {
      const res = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          reminder_date: nextDate,
        }),
      });
      const data = (await res.json()) as {
        reminder?: unknown;
        error?: string;
      };

      if (epoch !== flowEpochRef.current) return;

      if (!res.ok || !data.reminder) {
        setError(data.error ?? t("save_error"));
        return;
      }

      setSaved(true);
      savedTimerRef.current = setTimeout(() => router.push("/reminders"), 1500);
    } catch (error) {
      if (epoch !== flowEpochRef.current) return;
      setError(getErrorMessage(error, t("save_error")));
    } finally {
      setBusy(false);
    }
  }

  function handleManualSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void saveReminder(title, date);
  }

  if (saved) {
    return (
      <div className="content-in flex flex-1 flex-col items-center justify-center gap-6 py-16 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-hijau-tua text-white shadow-lg">
          <Check className="h-12 w-12" aria-hidden="true" />
        </div>
        <p className="text-3xl font-bold tracking-tight text-teks">{t("saved_success")}</p>
        <p className="text-xl text-teks/80">{t("going_to_reminders")}</p>
      </div>
    );
  }

  if (mode === "choose") {
    return (
      <div className="content-in flex flex-1 flex-col gap-8 py-4 pb-8">
        <h1 className="text-3xl font-bold tracking-tight text-teks">
          {t("reminder_new_title")}
        </h1>

        <p className="text-xl text-teks/80">{t("reminders_choose")}</p>

        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setMode("manual")}
            className={`flex min-h-24 w-full items-center gap-5 rounded-3xl bg-white px-6 text-start text-2xl font-semibold text-teks ring-1 ring-teks/20 shadow-sm transition duration-150 hover:bg-biru-lembut/60 active:scale-[0.97] ${FOCUS_RING}`}
          >
            <Keyboard
              className="h-10 w-10 shrink-0 text-biru-tua"
              aria-hidden="true"
            />
            {t("manual_add")}
          </button>

          <button
            type="button"
            onClick={() => setMode("voice")}
            className={`flex min-h-24 w-full items-center gap-5 rounded-3xl bg-white px-6 text-start text-2xl font-semibold text-teks ring-1 ring-teks/20 shadow-sm transition duration-150 hover:bg-biru-lembut/60 active:scale-[0.97] ${FOCUS_RING}`}
          >
            <Mic
              className="h-10 w-10 shrink-0 text-biru-tua"
              aria-hidden="true"
            />
            {t("speak_option")}
          </button>
        </div>

        <div className="mt-auto pb-4 text-center">
          <Link
            href="/"
            className={`inline-block rounded-2xl px-6 py-3 text-xl font-semibold text-biru-tua underline-offset-4 transition duration-150 hover:underline active:scale-[0.97] ${FOCUS_RING}`}
          >
            {t("back_home")}
          </Link>
        </div>
      </div>
    );
  }

  if (mode === "manual") {
    return (
      <div className="content-in flex flex-1 flex-col gap-8 py-4 pb-8">
        <h1 className="text-3xl font-bold tracking-tight text-teks">
          {t("reminder_new_title")}
        </h1>

        <form onSubmit={handleManualSubmit} className="flex flex-1 flex-col gap-8">
          <div className="space-y-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-biru/10">
            <div className="space-y-2">
              <label
                htmlFor="reminder-title"
                className="type-label block text-teks"
              >
                {t("title")}
              </label>
              <input
                id="reminder-title"
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={t("reminder_title_placeholder")}
                className={INPUT_STYLES}
                autoComplete="off"
                required
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="reminder-date"
                className="type-label block text-teks"
              >
                {t("date_label")}
              </label>
              <input
                id="reminder-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className={INPUT_STYLES}
                required
              />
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

  if (voicePhase === "confirm" && draft) {
    return (
      <div className="content-in flex flex-1 flex-col gap-8 py-2 pb-8">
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

        {editing ? (
          <form
            onSubmit={handleCorrectionSubmit}
            className="space-y-6 rounded-2xl border-2 border-biru/30 bg-white p-6 shadow-sm"
          >
            <div className="space-y-2">
              <label
                htmlFor="reminder-edit-title"
                className="type-label block text-teks"
              >
                {t("title")}
              </label>
              <input
                id="reminder-edit-title"
                type="text"
                value={editTitle}
                onChange={(event) => setEditTitle(event.target.value)}
                className={INPUT_STYLES}
                autoComplete="off"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="reminder-edit-date"
                className="type-label block text-teks"
              >
                {t("date_label")}
              </label>
              <input
                id="reminder-edit-date"
                type="date"
                value={editDate}
                onChange={(event) => setEditDate(event.target.value)}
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
        ) : (
          <>
            <div className="space-y-5 rounded-2xl border-2 border-biru/30 bg-white p-6 shadow-sm">
              <div>
                <p className="type-label text-biru-tua">
                  {t("title")}
                </p>
                <p className="mt-1 text-2xl font-semibold text-teks">
                  {draft.title ?? t("reminder_title_placeholder")}
                </p>
              </div>

              <div className="border-t border-biru/10 pt-5">
                <p className="type-label text-biru-tua">
                  {t("date_label")}
                </p>
                <div className="mt-1 flex items-center gap-3">
                  <Calendar
                    className="h-8 w-8 shrink-0 text-biru-tua"
                    aria-hidden="true"
                  />
                  <p className="text-2xl font-semibold text-teks">
                    {draft.date
                      ? formatMalayDate(draft.date, lang)
                      : t("date_required")}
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

            <div className="sticky bottom-0 z-10 -mx-4 space-y-3 border-t border-biru/20 bg-krim/95 px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur">
              <Button
                variant="success"
                size="lg"
                onClick={() => {
                  if ((draft.title ?? "").trim() === "" || !draft.date) {
                    startEditing();
                    return;
                  }
                  void saveReminder(draft.title ?? "", draft.date);
                }}
                disabled={busy}
              >
                {busy ? (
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
              <Button
                variant="soft"
                size="lg"
                onClick={startEditing}
                disabled={busy}
              >
                <Pencil className="h-6 w-6" aria-hidden="true" />
                {t("wrong_fix")}
              </Button>
              <Button
                variant="ghost"
                size="lg"
                onClick={() => router.push("/")}
                disabled={busy}
              >
                <X className="h-6 w-6" aria-hidden="true" />
                {t("discard")}
              </Button>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="content-in flex flex-1 flex-col gap-8 py-4 pb-8">
      <h1 className="text-3xl font-bold tracking-tight text-teks">
        {t("reminder_new_title")}
      </h1>

      <div className="space-y-3 rounded-3xl bg-biru-lembut p-6 text-center">
        <p className="type-label text-biru-tua">{t("example")}</p>
        <p className="text-2xl font-semibold text-biru-tua">
          &quot;Hari jadi ajiq 25 disember&quot;
        </p>
        <p className="text-xl text-teks/80">
          &quot;Jumpa doktor 15 januari&quot;
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-2xl bg-amber-50 px-5 py-4 text-lg text-amber-900 ring-1 ring-amber-300"
        >
          {error}
        </p>
      )}

      {voicePhase === "listening" ? (
        <div className="space-y-4">
          <div className="flex min-h-24 w-full items-center justify-center gap-4 rounded-3xl bg-biru-lembut px-6">
            <span className="flex h-12 w-12 animate-pulse items-center justify-center rounded-full bg-utama text-white">
              <Mic className="h-7 w-7" aria-hidden="true" />
            </span>
            <p className="text-2xl font-semibold text-utama">{t("listening")}</p>
          </div>
          <Button variant="soft" size="lg" onClick={stopListening}>
            <Square className="h-7 w-7 fill-current" aria-hidden="true" />
            {t("stop")}
          </Button>
        </div>
      ) : voicePhase === "analyzing" ? (
        <div className="flex min-h-24 w-full items-center justify-center gap-4 rounded-3xl bg-biru-lembut px-6">
          <Loader2
            className="h-8 w-8 animate-spin text-utama"
            aria-hidden="true"
          />
          <p className="text-2xl font-semibold text-utama">{t("processing")}</p>
        </div>
      ) : (
        <button
          type="button"
          onClick={startListening}
          className={`flex min-h-24 w-full items-center justify-center gap-4 rounded-3xl bg-utama px-6 text-2xl font-semibold text-white shadow-lg shadow-utama/30 transition-colors hover:bg-utama/90 active:scale-[0.98] ${FOCUS_RING}`}
        >
          <Mic className="h-10 w-10" aria-hidden="true" />
          {t("tap_to_speak")}
        </button>
      )}

      {voicePhase === "idle" && (
        <div className="mt-auto pb-4 text-center">
          <Link
            href="/"
            className={`inline-block rounded-2xl px-6 py-3 text-xl font-semibold text-biru-tua underline-offset-4 transition duration-150 hover:underline active:scale-[0.97] ${FOCUS_RING}`}
          >
            {t("back_home")}
          </Link>
        </div>
      )}
    </div>
  );
}
