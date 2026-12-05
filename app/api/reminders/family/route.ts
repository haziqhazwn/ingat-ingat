import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { hasFamilyAccess } from "@/lib/family-session";
import { parseReminderUpdates } from "@/lib/reminders-server";
import type { ReminderInsert } from "@/lib/reminders-server";

async function getMumId(supabase: NonNullable<ReturnType<typeof getAdminClient>["client"]>) {
  const { data: mumRows } = await supabase
    .from("family_members")
    .select("id")
    .ilike("role", "mum")
    .order("created_at", { ascending: true })
    .limit(1);
  return mumRows?.[0]?.id ?? null;
}

export async function GET() {
  if (!(await hasFamilyAccess())) {
    return NextResponse.json(
      { error: "Tidak dibenarkan. Sila log masuk dahulu." },
      { status: 401 }
    );
  }

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  // created_by is attribution only (ON DELETE SET NULL, migration 008):
  // deleting/recreating a mum member must not hide Mak's existing reminders.
  const { data, error } = await supabase
    .from("reminders")
    .select("*")
    .order("reminder_date", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("List family reminders error:", error);
    return NextResponse.json(
      { error: "Tidak dapat membaca senarai peringatan." },
      { status: 500 }
    );
  }

  return NextResponse.json({ reminders: data });
}

export async function POST(request: Request) {
  if (!(await hasFamilyAccess())) {
    return NextResponse.json(
      { error: "Tidak dibenarkan. Sila log masuk dahulu." },
      { status: 401 }
    );
  }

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

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  const mumId = await getMumId(supabase);
  if (!mumId) {
    return NextResponse.json(
      { error: "Mak belum didaftarkan dalam sistem." },
      { status: 404 }
    );
  }

  const insert: ReminderInsert = {
    title: updates.title,
    reminder_date: updates.reminder_date,
    created_by: mumId,
    status: updates.status ?? "aktif",
  };

  const { data, error } = await supabase
    .from("reminders")
    .insert(insert)
    .select()
    .single();

  if (error || !data) {
    console.error("Create family reminder error:", error);
    return NextResponse.json(
      { error: "Tidak dapat menyimpan peringatan." },
      { status: 500 }
    );
  }

  return NextResponse.json({ reminder: data }, { status: 201 });
}
