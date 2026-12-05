import { NextResponse } from "next/server";
import { chatCompletion } from "@/lib/ai/ai";
import { parseReminderVoiceDraft } from "@/lib/ai/reminder-voice";

const MAX_TEXT_LENGTH = 500;

export async function POST(request: Request) {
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

    const draft = parseReminderVoiceDraft(content);
    if (!draft) {
      throw new Error("AI response was not valid JSON");
    }

    return NextResponse.json(draft);
  } catch (error) {
    console.error("Analyze reminder error:", error);
    return NextResponse.json(
      { error: "Tidak dapat memahami suara anda. Sila cuba lagi." },
      { status: 500 }
    );
  }
}

function buildSystemPrompt(today: string): string {
  return `Extract the reminder title and date from this Malay text.
Today's date is ${today}. Resolve the year so the date is in the future (the next occurrence from today).
Return JSON: { title, date (YYYY-MM-DD) }

Examples:
- 'hari jadi ajiq 25 december' -> { title: 'Hari Jadi Ajiq', date: '2026-12-25' }
- 'jumpa doktor 15 januari' -> { title: 'Jumpa doktor', date: '2027-01-15' }
- 'bayar cukai jalan mac' -> { title: 'Bayar cukai jalan', date: '2027-03-01' }

Rules:
- Capitalise the title nicely.
- If no date is mentioned, set date to null.
- Do not invent information that is not in the input.
- Return valid JSON only, with no extra text.`;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
