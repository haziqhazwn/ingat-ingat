import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { authenticateAnyRequest } from "@/lib/api-auth";
import { parseItemUpdates } from "@/lib/items-server";

export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/items/[id]">
) {
  const auth = await authenticateAnyRequest(request);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;
  const { data, error } = await supabase
    .from("items")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Get item error:", error);
    return NextResponse.json(
      { error: "Tidak dapat membaca item." },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json({ error: "Item tidak dijumpai." }, { status: 404 });
  }

  return NextResponse.json({ item: data });
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext<"/api/items/[id]">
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

  const { updates, error: parseError } = parseItemUpdates(body);
  if (!updates) {
    return NextResponse.json({ error: parseError }, { status: 400 });
  }

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;
  const { data, error } = await supabase
    .from("items")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Item tidak dijumpai." },
      { status: 404 }
    );
  }

  return NextResponse.json({ item: data });
}

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<"/api/items/[id]">
) {
  const auth = await authenticateAnyRequest(request);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  const { error: remindersError } = await supabase
    .from("reminders_sent")
    .delete()
    .eq("item_id", id);

  if (remindersError) {
    console.error("Delete reminders error:", remindersError);
    return NextResponse.json(
      { error: "Tidak dapat memadam item." },
      { status: 500 }
    );
  }

  const { data, error } = await supabase
    .from("items")
    .delete()
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("Delete item error:", error);
    return NextResponse.json(
      { error: "Tidak dapat memadam item." },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json({ error: "Item tidak dijumpai." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
