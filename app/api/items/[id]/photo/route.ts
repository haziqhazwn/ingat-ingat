import { NextResponse, type NextRequest } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { authenticateAnyRequest } from "@/lib/api-auth";

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<"/api/items/[id]/photo">
) {
  const auth = await authenticateAnyRequest(request);
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;

  const admin = getAdminClient();
  if (admin.error) return admin.error;
  const supabase = admin.client;

  const { data: item } = await supabase
    .from("items")
    .select("id, source_image_url")
    .eq("id", id)
    .maybeSingle();

  if (!item) {
    return NextResponse.json(
      { error: "Item tidak dijumpai." },
      { status: 404 }
    );
  }

  if (item.source_image_url) {
    const { error: storageError } = await supabase.storage
      .from("letters")
      .remove([item.source_image_url]);

    if (storageError) {
      console.error("Delete letter photo error:", storageError);
      return NextResponse.json(
        { error: "Tidak dapat memadam gambar. Sila cuba lagi." },
        { status: 500 }
      );
    }
  }

  const { data: updated, error } = await supabase
    .from("items")
    .update({ source_image_url: null, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id, source_image_url")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: "Tidak dapat memadam gambar. Sila cuba lagi." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
