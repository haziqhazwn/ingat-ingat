import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { authenticateAnyRequest } from "@/lib/api-auth";
import { parseReminderUpdates } from "@/lib/reminders-server";
import type { ReminderInsert } from "@/lib/reminders-server";

export async function GET(request: NextRequest) {
  const auth = await authenticateAnyRequest(request);
  if (auth instanceof NextResponse) return auth;

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  const { data, error } = await supabase
    .from("reminders")
    .select("*")
    .order("reminder_date", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("List reminders error:", error);
    return NextResponse.json(
      { error: "Tidak dapat membaca senarai peringatan." },
      { status: 500 }
    );
  }

  return NextResponse.json({ reminders: data });
}

export async function POST(request: NextRequest) {
  const auth = await authenticateAnyRequest(request);
  if (auth instanceof NextResponse) return auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Permintaan tidak sah." },
      { status: 400 }
    );
  }

  const { updates, error: parseError } = parseReminderUpdates(body);
  if (!updates) {
    return NextResponse.json({ error: parseError }, { status: 400 });
  }
  if (!updates.title) {
    return NextResponse.json({ error: "Tajuk diperlukan." }, { status: 400 });
  }
  if (!updates.reminder_date) {
    return NextResponse.json({ error: "Tarikh diperlukan." }, { status: 400 });
  }

  const insert: ReminderInsert = {
    title: updates.title,
    reminder_date: updates.reminder_date,
    status: updates.status ?? "aktif",
  };

  if (typeof body === "object" && body !== null) {
    const raw = body as Record<string, unknown>;
    if (typeof raw.created_by === "string" && raw.created_by !== "") {
      insert.created_by = raw.created_by;
    }
  }

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  if (insert.created_by === undefined) {
    const { data: mumRows } = await supabase
      .from("family_members")
      .select("id")
      .ilike("role", "mum")
      .order("created_at", { ascending: true })
      .limit(1);
    insert.created_by = mumRows?.[0]?.id ?? null;
  }

  const { data, error } = await supabase
    .from("reminders")
    .insert(insert)
    .select()
    .single();

  if (error || !data) {
    console.error("Create reminder error:", error);
    return NextResponse.json(
      { error: "Tidak dapat menyimpan peringatan." },
      { status: 500 }
    );
  }

  return NextResponse.json({ reminder: data }, { status: 201 });
}
