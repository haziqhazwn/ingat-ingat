import { NextResponse, type NextRequest } from "next/server";
import { authenticateAnyRequest } from "@/lib/api-auth";
import { chatCompletion } from "@/lib/ai/ai";
import { parseVoiceDraft } from "@/lib/ai/voice";

const MAX_TEXT_LENGTH = 500;

export async function POST(request: NextRequest) {
  const auth = await authenticateAnyRequest(request);
  if (auth instanceof NextResponse) return auth;

  let body: { text?: unknown };
  try {
    body = (await request.json()) as { text?: unknown };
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

  const today = new Date();
  const todayString = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  try {
    const content = await chatCompletion([
      {
        role: "system",
        content: buildSystemPrompt(todayString),
      },
      { role: "user", content: text.trim() },
    ]);

    const draft = parseVoiceDraft(content);
    if (!draft) {
      throw new Error("AI response was not valid JSON");
    }

    return NextResponse.json(draft);
  } catch (error) {
    console.error("Analyze voice error:", error);
    return NextResponse.json(
      { error: "Tidak dapat memahami suara anda. Sila cuba lagi." },
      { status: 500 }
    );
  }
}

function buildSystemPrompt(today: string): string {
  return `Extract structured information from this Malay voice input about a recurring payment or reminder.
Today's date is ${today}. Compute due_date as the next occurrence from today.
Return JSON: { title, category, amount (number or null), recurrence (describe the pattern), due_date (next occurrence as YYYY-MM-DD or null) }
category must be one of: bil_utiliti, rumah, kereta, duit_kutu, derma, lain-lain.
Return valid JSON only, with no extra text.

Examples:
- 'duit kutu 200 setiap 5 haribulan' -> { "title": "Duit kutu", "category": "duit_kutu", "amount": 200, "recurrence": "setiap_bulan_pada_hari_5", "due_date": "2026-01-05" }
- 'derma masjid setiap Jumaat' -> { "title": "Derma masjid", "category": "derma", "amount": null, "recurrence": "setiap_jumaat", "due_date": "2026-12-11" }

Rules:
- If the amount is not mentioned, set amount to null.
- If no date or pattern is mentioned, set recurrence and due_date to null.
- Do not invent information that is not in the input.`;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
