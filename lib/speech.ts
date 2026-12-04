import { formatMalayDate } from "@/lib/utils/dates";
import type { AnalyzedLetter } from "@/lib/ai/analyze-letter";
import type { Item } from "@/lib/supabase/types";

const STATUS_SPEECH: Record<string, string> = {
  belum_bayar: "Belum bayar.",
  sudah_bayar: "Sudah dibayar.",
  lewat: "Sudah lewat.",
};

export function buildLetterSpeechText(letter: AnalyzedLetter): string {
  const sentences: string[] = [];

  const jenis = letter.jenis ?? "surat";
  if (letter.daripada) {
    sentences.push(`Ini adalah ${jenis} daripada ${letter.daripada}.`);
  } else {
    sentences.push(`Ini adalah ${jenis}.`);
  }

  if (letter.jumlah !== null) {
    sentences.push(`Jumlah ${letter.jumlah} ringgit.`);
  }

  if (letter.tarikh_akhir) {
    sentences.push(`Tarikh akhir ${formatMalayDate(letter.tarikh_akhir)}.`);
  }

  if (letter.penjelasan_ringkas) {
    sentences.push(letter.penjelasan_ringkas);
  }

  if (letter.apa_perlu_buat.length > 0) {
    sentences.push(`Apa perlu buat: ${letter.apa_perlu_buat.join(", ")}.`);
  }

  return sentences.join(" ");
}

export function buildItemSpeechText(item: Item): string {
  const sentences: string[] = [`${item.title}.`];

  if (item.amount !== null) {
    sentences.push(`Jumlah ${item.amount} ringgit.`);
  }

  if (item.due_date) {
    sentences.push(`Tarikh akhir ${formatMalayDate(item.due_date)}.`);
  }

  const status = STATUS_SPEECH[item.status];
  if (status) {
    sentences.push(status);
  }

  return sentences.join(" ");
}
