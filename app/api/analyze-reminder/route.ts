import { NextResponse, type NextRequest } from "next/server";
import { authenticateAnyRequest } from "@/lib/api-auth";
import { extractReminderDraft } from "@/lib/ai/reminder-extract";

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

  try {
    const draft = await extractReminderDraft(text);
    return NextResponse.json(draft);
  } catch (error) {
    console.error("Analyze reminder error:", error);
    return NextResponse.json(
      { error: "Tidak dapat memahami suara anda. Sila cuba lagi." },
      { status: 500 }
    );
  }
}
