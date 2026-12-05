import { formatMalayDate } from "@/lib/utils/dates";
import type { Language } from "@/lib/i18n";
import type { AnalyzedLetter } from "@/lib/ai/analyze-letter";
import type { Item } from "@/lib/supabase/types";

const STATUS_SPEECH: Record<string, Record<Language, string>> = {
  belum_bayar: { bm: "Belum bayar.", en: "Not paid yet." },
  sudah_bayar: { bm: "Sudah dibayar.", en: "Already paid." },
  lewat: { bm: "Sudah lewat.", en: "Overdue." },
};

export function buildLetterSpeechText(
  letter: AnalyzedLetter,
  lang: Language = "bm"
): string {
  const sentences: string[] = [];

  const jenis = letter.jenis ?? (lang === "en" ? "letter" : "surat");
  if (letter.daripada) {
    sentences.push(
      lang === "en"
        ? `This is ${jenis} from ${letter.daripada}.`
        : `Ini adalah ${jenis} daripada ${letter.daripada}.`
    );
  } else {
    sentences.push(
      lang === "en" ? `This is ${jenis}.` : `Ini adalah ${jenis}.`
    );
  }

  if (letter.jumlah !== null) {
    sentences.push(
      lang === "en"
        ? `Amount: ${letter.jumlah} ringgit.`
        : `Jumlah ${letter.jumlah} ringgit.`
    );
  }

  if (letter.tarikh_akhir) {
    sentences.push(
      lang === "en"
        ? `Due date: ${formatMalayDate(letter.tarikh_akhir, lang)}.`
        : `Tarikh akhir ${formatMalayDate(letter.tarikh_akhir, lang)}.`
    );
  }

  if (letter.penjelasan_ringkas) {
    sentences.push(letter.penjelasan_ringkas);
  }

  if (letter.apa_perlu_buat.length > 0) {
    sentences.push(
      lang === "en"
        ? `What to do: ${letter.apa_perlu_buat.join(", ")}.`
        : `Apa perlu buat: ${letter.apa_perlu_buat.join(", ")}.`
    );
  }

  return sentences.join(" ");
}

export function buildItemSpeechText(
  item: Item,
  lang: Language = "bm"
): string {
  const sentences: string[] = [`${item.title}.`];

  if (item.amount !== null) {
    sentences.push(
      lang === "en"
        ? `Amount: ${item.amount} ringgit.`
        : `Jumlah ${item.amount} ringgit.`
    );
  }

  if (item.due_date) {
    sentences.push(
      lang === "en"
        ? `Due date: ${formatMalayDate(item.due_date, lang)}.`
        : `Tarikh akhir ${formatMalayDate(item.due_date, lang)}.`
    );
  }

  const status = STATUS_SPEECH[item.status];
  if (status) {
    sentences.push(status[lang]);
  }

  return sentences.join(" ");
}
