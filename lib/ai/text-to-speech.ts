import "server-only";

const DEFAULT_ILMU_BASE_URL = "https://api.ilmu.ai/v1";
const DEFAULT_TTS_MODEL = "ilmu-tts-v2.1";
// Warm, personable female voice — the same "caring daughter" persona on
// every device (cloud-rendered, not the per-device browser default).
const DEFAULT_TTS_VOICE = "coral";

export type SpeechLang = "bm" | "en";

const API_LANGUAGE: Record<SpeechLang, string> = {
  bm: "ms",
  en: "en",
};

export async function speakText(
  text: string,
  lang: SpeechLang = "bm"
): Promise<Blob> {
  const apiKey = process.env.ILMU_API_KEY;
  if (!apiKey) {
    throw new Error("ILMU_API_KEY is not set");
  }

  const baseUrl = process.env.ILMU_BASE_URL ?? DEFAULT_ILMU_BASE_URL;
  const model = process.env.ILMU_TTS_MODEL ?? DEFAULT_TTS_MODEL;
  const voice = process.env.ILMU_TTS_VOICE ?? DEFAULT_TTS_VOICE;

  const res = await fetch(`${baseUrl}/audio/speech`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      input: text,
      voice,
      language: API_LANGUAGE[lang],
      response_format: "mp3",
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Ilmu TTS request failed (${res.status}): ${detail}`);
  }

  return await res.blob();
}
