"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Mic, Square } from "lucide-react";
import Button from "@/components/Button";
import InfoCard from "@/components/mum/InfoCard";
import { CATEGORY_LABELS, ITEM_CATEGORIES } from "@/lib/items";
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

const SAVE_ERROR_MESSAGE = "Tidak dapat menyimpan. Sila cuba lagi.";

export default function VoiceAddPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [transcript, setTranscript] = useState("");
  const [draft, setDraft] = useState<VoiceItemDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const listeningRef = useRef<MalaySpeechController | null>(null);

  function startListening() {
    setError(null);
    setDraft(null);
    setTranscript("");
    setEditing(false);
    setEditDraft(null);

    if (!isSpeechRecognitionSupported()) {
      setError("Pelayar anda tidak menyokong input suara.");
      return;
    }

    setPhase("listening");
    const controller = listenForMalaySpeech();
    listeningRef.current = controller;

    controller.result
      .then((text) => processTranscript(text))
      .catch((listenError: Error) => {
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
    setTranscript(text);
    setPhase("analyzing");

    try {
      const res = await fetch("/api/analyze-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = (await res.json()) as VoiceItemDraft | { error: string };

      if (!res.ok || "error" in data) {
        setError(
          "error" in data
            ? data.error
            : "Tidak dapat memahami suara anda. Sila cuba lagi."
        );
        setPhase("idle");
        return;
      }

      setDraft(data);
      setPhase("confirm");
    } catch (error) {
      setError(
        getErrorMessage(error, "Tidak dapat memahami suara anda. Sila cuba lagi.")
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

    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title ?? "Peringatan",
          category: draft.category,
          amount: draft.amount,
          due_date: draft.due_date,
          recurrence: draft.recurrence,
          ai_explanation: { source: "voice", text: transcript, draft },
        }),
      });
      const data = (await res.json()) as { item?: unknown; error?: string };

      if (!res.ok || !data.item) {
        setError(data.error ?? SAVE_ERROR_MESSAGE);
        setPhase("confirm");
        return;
      }

      setPhase("saved");
      setTimeout(() => router.push("/list"), 1500);
    } catch (error) {
      setError(getErrorMessage(error, SAVE_ERROR_MESSAGE));
      setPhase("confirm");
    }
  }

  if (phase === "saved") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-16 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-hijau text-white shadow-lg">
          <Check className="h-12 w-12" aria-hidden="true" />
        </div>
        <p className="text-3xl font-bold text-teks">Berjaya disimpan!</p>
        <p className="text-xl text-teks/70">Menuju ke senarai bil...</p>
      </div>
    );
  }

  if ((phase === "confirm" || phase === "saving") && draft) {
    return (
      <div className="flex flex-col gap-8 py-2 pb-8">
        <h1 className="text-3xl font-bold text-teks">Ringkasan Peringatan</h1>

        {transcript && (
          <div className="rounded-3xl bg-biru-lembut p-6">
            <p className="text-lg font-semibold text-biru">Anda cakap</p>
            <p className="mt-2 text-xl font-medium text-teks">
              &quot;{transcript}&quot;
            </p>
          </div>
        )}

        <div className="space-y-4">
          <InfoCard label="Tajuk" value={draft.title} />
          <InfoCard
            label="Kategori"
            value={CATEGORY_LABELS[draft.category] ?? draft.category}
          />
          <InfoCard
            label="Jumlah"
            value={
              draft.amount !== null ? `RM${draft.amount.toFixed(2)}` : null
            }
          />
          <InfoCard
            label="Tarikh akhir"
            value={draft.due_date ? formatMalayDate(draft.due_date) : null}
          />
          <InfoCard label="Kitaran" value={draft.recurrence} />
        </div>

        {editing && editDraft ? (
          <form
            onSubmit={handleCorrectionSubmit}
            className="space-y-6 rounded-3xl bg-white p-6 ring-1 ring-biru/10"
          >
            <div className="space-y-2">
              <label
                htmlFor="edit-title"
                className="block text-lg font-semibold text-teks"
              >
                Tajuk
              </label>
              <input
                id="edit-title"
                type="text"
                value={editDraft.title}
                onChange={(event) =>
                  setEditDraft({ ...editDraft, title: event.target.value })
                }
                className="h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="edit-category"
                className="block text-lg font-semibold text-teks"
              >
                Kategori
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
                className="h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none"
              >
                {ITEM_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {CATEGORY_LABELS[category]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="edit-jumlah"
                className="block text-lg font-semibold text-teks"
              >
                Jumlah (RM)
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
                className="h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="edit-tarikh"
                className="block text-lg font-semibold text-teks"
              >
                Tarikh akhir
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
                className="h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="edit-kitaran"
                className="block text-lg font-semibold text-teks"
              >
                Kitaran
              </label>
              <input
                id="edit-kitaran"
                type="text"
                value={editDraft.kitaran}
                onChange={(event) =>
                  setEditDraft({ ...editDraft, kitaran: event.target.value })
                }
                className="h-16 w-full rounded-2xl border-2 border-biru/30 bg-white px-5 text-2xl focus:border-utama focus:outline-none"
              />
            </div>

            <div className="space-y-4">
              <Button type="submit" variant="success" size="lg">
                💾 Simpan Pembetulan
              </Button>
              <Button
                type="button"
                variant="soft"
                size="lg"
                onClick={cancelEditing}
              >
                Batal
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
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
                  Menyimpan...
                </>
              ) : (
                "💾 Simpan"
              )}
            </Button>
            <Button variant="soft" size="lg" onClick={startEditing}>
              ✏️ Salah? Betulkan
            </Button>
            <Button variant="soft" size="lg" onClick={startListening}>
              🔁 Cuba lagi
            </Button>
          </div>
        )}

        {error && (
          <p className="rounded-2xl bg-amber-50 px-5 py-4 text-lg text-amber-900 ring-1 ring-amber-300">
            {error}
          </p>
        )}

        <div className="pb-4 text-center">
          <Link
            href="/"
            className="inline-block rounded-2xl px-6 py-3 text-xl font-semibold text-utama underline-offset-4 hover:underline"
          >
            Kembali ke skrin utama
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-8 py-4 pb-8">
      <h1 className="text-3xl font-bold text-teks">Tambah secara suara</h1>

      <div className="space-y-3 rounded-3xl bg-biru-lembut p-6 text-center">
        <p className="text-xl font-semibold text-teks">Contoh:</p>
        <p className="text-2xl font-bold text-biru">
          &quot;Duit kutu 200 setiap 5 haribulan&quot;
        </p>
        <p className="text-xl text-teks/70">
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
            <p className="text-2xl font-bold text-utama">
              Sedang mendengar...
            </p>
          </div>
          <Button variant="soft" size="lg" onClick={stopListening}>
            <Square className="h-7 w-7 fill-current" aria-hidden="true" />
            ⏹️ Berhenti
          </Button>
        </div>
      ) : phase === "analyzing" ? (
        <div className="flex min-h-24 w-full items-center justify-center gap-4 rounded-3xl bg-biru-lembut px-6">
          <Loader2 className="h-8 w-8 animate-spin text-utama" aria-hidden="true" />
          <p className="text-2xl font-bold text-utama">Sedang memproses...</p>
        </div>
      ) : (
        <button
          type="button"
          onClick={startListening}
          className="flex min-h-24 w-full items-center justify-center gap-4 rounded-3xl bg-utama px-6 text-2xl font-bold text-white shadow-lg shadow-utama/30 transition-colors hover:bg-utama/90 active:scale-[0.98]"
        >
          <Mic className="h-10 w-10" aria-hidden="true" />
          Tekan untuk cakap
        </button>
      )}

      {phase === "idle" && (
        <div className="mt-auto pb-4 text-center">
          <Link
            href="/"
            className="inline-block rounded-2xl px-6 py-3 text-xl font-semibold text-utama underline-offset-4 hover:underline"
          >
            Kembali ke skrin utama
          </Link>
        </div>
      )}
    </div>
  );
}
