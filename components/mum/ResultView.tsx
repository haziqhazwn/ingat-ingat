"use client";

import {
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ms } from "date-fns/locale";
import { TriangleAlert } from "lucide-react";
import Button from "@/components/Button";
import {
  getTempResultServerSnapshot,
  getTempResultSnapshot,
  parseTempResult,
  subscribeTempResults,
  updateTempResult,
} from "@/lib/temp-results";
import type { AnalyzedLetter } from "@/lib/ai/analyze-letter";

type CorrectionDraft = {
  jenis: string;
  jumlah: string;
  tarikh_akhir: string;
};

export default function ResultView({ tempId }: { tempId: string | null }) {
  const getSnapshot = useCallback(() => getTempResultSnapshot(tempId), [tempId]);
  const raw = useSyncExternalStore(
    subscribeTempResults,
    getSnapshot,
    getTempResultServerSnapshot
  );
  const stored = useMemo(() => parseTempResult(raw), [raw]);

  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<CorrectionDraft | null>(null);

  const letter = stored?.result ?? null;

  if (raw === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <p className="text-2xl text-teks/70">Memuatkan...</p>
      </div>
    );
  }

  if (!letter) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-8 py-16 text-center">
        <p className="text-2xl font-bold text-teks">Surat tidak dijumpai.</p>
        <Link
          href="/"
          className="inline-flex min-h-16 w-full max-w-xs items-center justify-center rounded-2xl bg-hijau px-6 text-2xl font-bold text-white shadow-md"
        >
          Ambil gambar semula
        </Link>
      </div>
    );
  }

  function startEditing() {
    setNotice(null);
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
    setNotice("Pembetulan sudah disimpan.");
  }

  return (
    <div className="flex flex-col gap-8 py-2 pb-8">
      <h1 className="text-3xl font-bold text-teks">Ringkasan Surat</h1>

      {stored?.photo && (
        <img
          src={stored.photo}
          alt="Gambar surat asal"
          className="max-h-72 w-full rounded-3xl bg-white object-contain ring-1 ring-biru/20"
        />
      )}

      {letter.keyakinan === "rendah" && (
        <div className="flex items-center gap-3 rounded-2xl bg-amber-50 px-5 py-4 text-xl font-medium text-amber-900 ring-1 ring-amber-300">
          <TriangleAlert className="h-7 w-7 shrink-0" aria-hidden="true" />
          Sila semak dengan surat asal
        </div>
      )}

      <div className="space-y-4">
        <InfoCard label="Jenis" value={letter.jenis} />
        <InfoCard label="Daripada" value={letter.daripada} />
        <InfoCard
          label="Jumlah"
          value={letter.jumlah !== null ? `RM${letter.jumlah.toFixed(2)}` : null}
        />
        <InfoCard
          label="Tarikh akhir"
          value={letter.tarikh_akhir ? formatTarikh(letter.tarikh_akhir) : null}
        />

        {letter.apa_perlu_buat.length > 0 && (
          <div className="rounded-3xl bg-white p-6 ring-1 ring-biru/10">
            <p className="text-lg font-semibold text-biru">Apa perlu buat</p>
            <ol className="mt-3 list-decimal space-y-2 pl-6 text-2xl font-medium text-teks">
              {letter.apa_perlu_buat.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        )}

        {letter.penjelasan_ringkas && (
          <div className="rounded-3xl bg-biru-lembut p-6">
            <p className="text-lg font-semibold text-biru">Penjelasan</p>
            <p className="mt-2 text-2xl font-medium text-teks">
              {letter.penjelasan_ringkas}
            </p>
          </div>
        )}

        {letter.tidak_pasti && (
          <div className="rounded-3xl bg-white p-6 ring-1 ring-amber-200">
            <p className="text-lg font-semibold text-amber-700">Tidak pasti</p>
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
              Jenis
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
              Jumlah (RM)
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
              Tarikh akhir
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
            variant="soft"
            size="lg"
            onClick={() => setNotice("Ciri suara akan datang tidak lama lagi.")}
          >
            🔊 Dengar
          </Button>
          <Button
            variant="success"
            size="lg"
            onClick={() => setNotice("Ciri simpan akan datang tidak lama lagi.")}
          >
            💾 Simpan
          </Button>
          <Button variant="soft" size="lg" onClick={startEditing}>
            ✏️ Salah? Betulkan
          </Button>
        </div>
      )}

      {notice && (
        <p className="rounded-2xl bg-biru-lembut px-5 py-4 text-center text-lg text-teks">
          {notice}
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

function InfoCard({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="rounded-3xl bg-white p-6 ring-1 ring-biru/10">
      <p className="text-lg font-semibold text-biru">{label}</p>
      <p className="mt-1 text-2xl font-bold text-teks">{value ?? "Tiada"}</p>
    </div>
  );
}

function formatTarikh(tarikh: string): string {
  try {
    return format(parseISO(tarikh), "EEEE, d MMMM yyyy", { locale: ms });
  } catch {
    return tarikh;
  }
}
