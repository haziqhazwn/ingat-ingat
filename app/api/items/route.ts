import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { authenticateAnyRequest } from "@/lib/api-auth";
import { isItemStatus, parseItemUpdates, uploadLetterPhoto } from "@/lib/items-server";
import type { Database } from "@/lib/supabase/types";

type ItemInsert = Database["public"]["Tables"]["items"]["Insert"];

export async function GET(request: NextRequest) {
  const auth = await authenticateAnyRequest(request);
  if (auth instanceof NextResponse) return auth;

  const status = new URL(request.url).searchParams.get("status");

  if (status && !isItemStatus(status)) {
    return NextResponse.json({ error: "Status tidak sah." }, { status: 400 });
  }

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;
  let query = supabase.from("items").select("*");
  if (status) {
    query = query.eq("status", status);
  }
  const { data, error } = await query
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("List items error:", error);
    return NextResponse.json(
      { error: "Tidak dapat membaca senarai item." },
      { status: 500 }
    );
  }

  return NextResponse.json({ items: data });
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

  const { updates, error: parseError } = parseItemUpdates(body);
  if (!updates) {
    return NextResponse.json({ error: parseError }, { status: 400 });
  }
  if (!updates.title) {
    return NextResponse.json({ error: "Tajuk diperlukan." }, { status: 400 });
  }
  if (!updates.category) {
    return NextResponse.json(
      { error: "Kategori diperlukan." },
      { status: 400 }
    );
  }

  const insert: ItemInsert = {
    title: updates.title,
    category: updates.category,
    amount: updates.amount ?? null,
    due_date: updates.due_date ?? null,
    recurrence: updates.recurrence ?? null,
    status: updates.status ?? "belum_bayar",
    source_image_url: updates.source_image_url ?? null,
    ai_explanation: updates.ai_explanation ?? null,
    confidence: updates.confidence ?? null,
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

  if (typeof body === "object" && body !== null) {
    const raw = body as Record<string, unknown>;
    if (typeof raw.image_data_url === "string" && raw.image_data_url !== "") {
      try {
        insert.source_image_url = await uploadLetterPhoto(
          supabase,
          raw.image_data_url
        );
      } catch (uploadError) {
        console.error("Upload letter photo error:", uploadError);
        return NextResponse.json(
          { error: "Tidak dapat menyimpan gambar. Sila cuba lagi." },
          { status: 500 }
        );
      }
    }
  }

  const { data, error } = await supabase
    .from("items")
    .insert(insert)
    .select()
    .single();

  if (error || !data) {
    console.error("Create item error:", error);
    return NextResponse.json(
      { error: "Tidak dapat menyimpan item." },
      { status: 500 }
    );
  }

  return NextResponse.json({ item: data }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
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

  const id =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>).id
      : undefined;

  if (typeof id !== "string" || id === "") {
    return NextResponse.json({ error: "id diperlukan." }, { status: 400 });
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
