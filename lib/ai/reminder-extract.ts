import "server-only";

import { chatCompletion, type AiMessage } from "@/lib/ai/ai";
import {
  parseReminderVoiceDraft,
  type ReminderVoiceDraft,
} from "@/lib/ai/reminder-voice";

const MAX_TEXT_LENGTH = 500;

export function buildReminderExtractionPrompt(today: string): string {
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

export async function extractReminderDraft(
  text: string
): Promise<ReminderVoiceDraft> {
  const trimmed = text.trim();
  if (trimmed === "") {
    throw new Error("Teks diperlukan.");
  }
  if (trimmed.length > MAX_TEXT_LENGTH) {
    throw new Error("Teks terlalu panjang.");
  }

  const today = new Date();
  const todayString = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

  const messages: AiMessage[] = [
    { role: "system", content: buildReminderExtractionPrompt(todayString) },
    { role: "user", content: trimmed },
  ];

  const content = await chatCompletion(messages);
  const draft = parseReminderVoiceDraft(content);
  if (!draft) {
    throw new Error("AI response was not valid JSON");
  }
  return {
    title: draft.title,
    date: draft.date !== null ? resolveFutureDate(draft.date, todayString) : null,
  };
}

function resolveFutureDate(date: string, today: string): string {
  let resolved = date;
  let iterations = 0;
  while (resolved < today && iterations < 5) {
    const [year, month, day] = resolved.split("-");
    resolved = `${Number(year) + 1}-${month}-${day}`;
    iterations++;
  }
  return resolved;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
