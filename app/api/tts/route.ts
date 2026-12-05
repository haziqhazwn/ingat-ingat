import { NextResponse, type NextRequest } from "next/server";
import { authenticateAnyRequest } from "@/lib/api-auth";
import { speakText, type SpeechLang } from "@/lib/ai/text-to-speech";

const MAX_TEXT_LENGTH = 10000;

export async function POST(request: NextRequest) {
  const auth = await authenticateAnyRequest(request);
  if (auth instanceof NextResponse) return auth;

  let body: { text?: unknown; lang?: unknown; language?: unknown };
  try {
    body = (await request.json()) as {
      text?: unknown;
      lang?: unknown;
      language?: unknown;
    };
  } catch {
    return NextResponse.json(
      { error: "Permintaan tidak sah." },
      { status: 400 }
    );
  }

  const text = body.text;
  if (typeof text !== "string" || text.trim() === "") {
    return NextResponse.json({ error: "Teks diperlukan." }, { status: 400 });
  }
  if (text.length > MAX_TEXT_LENGTH) {
    return NextResponse.json(
      { error: "Teks terlalu panjang." },
      { status: 400 }
    );
  }

  // Accept `language` ("ms" | "en") or the older `lang` ("bm" | "en") field.
  const languageField = body.language;
  const langField = body.lang;
  const lang: SpeechLang =
    languageField === "ms" || languageField === "bm"
      ? "bm"
      : languageField === "en"
        ? "en"
        : langField === "en"
          ? "en"
          : "bm";

  try {
    const audio = await speakText(text.trim(), lang);
    return new NextResponse(await audio.arrayBuffer(), {
      headers: {
        "Content-Type": audio.type || "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("TTS error:", error);
    return NextResponse.json(
      { error: "Tidak dapat menjana suara. Sila cuba lagi." },
      { status: 500 }
    );
  }
}
