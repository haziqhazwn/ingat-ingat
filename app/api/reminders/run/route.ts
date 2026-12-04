import { NextResponse } from "next/server";
import { hasFamilyAccess } from "@/lib/family-session";
import { checkAndSendReminders } from "@/lib/reminders/check-and-send";

async function handleRequest(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  const hasCronSecret =
    Boolean(secret) && authorization === `Bearer ${secret}`;

  if (!hasCronSecret && !(await hasFamilyAccess())) {
    return NextResponse.json({ error: "Tidak dibenarkan." }, { status: 401 });
  }

  try {
    const summary = await checkAndSendReminders();
    return NextResponse.json({ ok: true, summary });
  } catch (error) {
    console.error("Run reminders error:", error);
    return NextResponse.json(
      { error: "Tidak dapat menjalankan peringatan." },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleRequest(request);
}

export async function POST(request: Request) {
  return handleRequest(request);
}
