import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { authenticateAnyRequest } from "@/lib/api-auth";
import { parseReminderUpdates } from "@/lib/reminders-server";

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext<"/api/reminders/[id]">
) {
  const auth = await authenticateAnyRequest(request);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;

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

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;
  const { data, error } = await supabase
    .from("reminders")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Peringatan tidak dijumpai." },
      { status: 404 }
    );
  }

  return NextResponse.json({ reminder: data });
}

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<"/api/reminders/[id]">
) {
  const auth = await authenticateAnyRequest(request);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  const { data, error } = await supabase
    .from("reminders")
    .delete()
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("Delete reminder error:", error);
    return NextResponse.json(
      { error: "Tidak dapat memadam peringatan." },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json(
      { error: "Peringatan tidak dijumpai." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true });
}
