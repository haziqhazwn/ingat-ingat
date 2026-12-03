import "server-only";

export type LetterConfidence = "tinggi" | "sederhana" | "rendah";

export type AnalyzedLetter = {
  jenis: string | null;
  daripada: string | null;
  jumlah: number | null;
  tarikh_akhir: string | null;
  apa_perlu_buat: string[];
  penjelasan_ringkas: string;
  keyakinan: LetterConfidence;
  tidak_pasti: string | null;
};

const DEFAULT_ILMU_BASE_URL = "https://api.ilmu.ai/v1";
const DEFAULT_VISION_MODEL = "ilmu-vision-v1.3";
const CONFIDENCE_VALUES = ["tinggi", "sederhana", "rendah"];

const SYSTEM_PROMPT = `You ialah pembantu yang membantu membaca dan menjelaskan surat dan bil rasmi dalam Bahasa Melayu yang mudah.

Anda akan menerima gambar surat atau bil. Sila analisis dan kembalikan JSON dengan format ini:

{
  "jenis": "jenis surat/bil (contoh: Bil TNB, Surat Saman, Bil Air)",
  "daripada": "siapa yang hantar (contoh: TNB, PDB, Maybank)",
  "jumlah": number atau null (dalam RM, tanpa simbol),
  "tarikh_akhir": "YYYY-MM-DD" atau null,
  "apa_perlu_buat": ["langkah 1", "langkah 2"] (1-3 langkah pendek),
  "penjelasan_ringkas": "1-2 ayat menerangkan surat ini dalam bahasa yang mudah difahami",
  "keyakinan": "tinggi" | "sederhana" | "rendah",
  "tidak_past": "nyatakan apa yang tidak pasti, jika ada"
}

Peraturan:
- Gunakan bahasa Melayu yang mudah, bukan bahasa rasmi
- Jika tidak boleh baca sesuatu, set null dan set keyakinan ke "rendah"
- Jika tiada tarikh akhir, set null
- Jika tiada jumlah, set null
- Jangan reka maklumat yang tidak ada dalam gambar`;

type ChatCompletionResponse = {
  choices: { message: { content: string } }[];
};

export async function imageToBase64(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());
  return buffer.toString("base64");
}

export async function analyzeLetter(
  imageBase64: string,
  imageUrl?: string
): Promise<AnalyzedLetter> {
  const apiKey = process.env.ILMU_API_KEY;
  if (!apiKey) {
    throw new Error("ILMU_API_KEY is not set");
  }

  const baseUrl = process.env.ILMU_BASE_URL ?? DEFAULT_ILMU_BASE_URL;
  const model = process.env.ILMU_VISION_MODEL ?? DEFAULT_VISION_MODEL;

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Sila analisis gambar surat atau bil ini dan kembalikan JSON.",
            },
            {
              type: "image_url",
              image_url: {
                url:
                  imageUrl ??
                  `data:${sniffMimeType(imageBase64)};base64,${imageBase64}`,
                detail: "high",
              },
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Ilmu vision request failed (${res.status}): ${detail}`);
  }

  const data = (await res.json()) as ChatCompletionResponse;
  const content = data.choices[0]?.message?.content ?? "";
  return parseAnalyzedLetter(content);
}

function parseAnalyzedLetter(content: string): AnalyzedLetter {
  const data = extractJsonObject(content);

  return {
    jenis: parseString(data.jenis),
    daripada: parseString(data.daripada),
    jumlah: parseJumlah(data.jumlah),
    tarikh_akhir: parseTarikhAkhir(data.tarikh_akhir),
    apa_perlu_buat: parseLangkah(data.apa_perlu_buat),
    penjelasan_ringkas:
      typeof data.penjelasan_ringkas === "string"
        ? data.penjelasan_ringkas
        : "",
    keyakinan: parseKeyakinan(data.keyakinan),
    tidak_pasti: parseString(data.tidak_pasti ?? data.tidak_past),
  };
}

function extractJsonObject(text: string): Record<string, unknown> {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [fenced?.[1], text];

  for (const candidate of candidates) {
    if (!candidate) continue;
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start === -1 || end <= start) continue;
    try {
      return JSON.parse(candidate.slice(start, end + 1)) as Record<
        string,
        unknown
      >;
    } catch {
      continue;
    }
  }

  throw new Error("AI response was not valid JSON");
}

function parseString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function parseJumlah(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.]/g, "");
    if (cleaned === "") return null;
    const num = Number(cleaned);
    if (Number.isFinite(num)) return num;
  }
  return null;
}

function parseTarikhAkhir(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

function parseLangkah(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((step): step is string => typeof step === "string" && step.trim() !== "")
    .slice(0, 3);
}

function parseKeyakinan(value: unknown): LetterConfidence {
  return typeof value === "string" && CONFIDENCE_VALUES.includes(value)
    ? (value as LetterConfidence)
    : "rendah";
}

function sniffMimeType(base64: string): string {
  if (base64.startsWith("iVBORw0KGgo")) return "image/png";
  if (base64.startsWith("/9j/")) return "image/jpeg";
  if (base64.startsWith("UklGR")) return "image/webp";
  if (base64.startsWith("R0lGOD")) return "image/gif";
  return "image/jpeg";
}
