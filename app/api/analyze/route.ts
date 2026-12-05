import { NextResponse, type NextRequest } from "next/server";
import { authenticateAnyRequest } from "@/lib/api-auth";
import { analyzeLetter, imageToBase64 } from "@/lib/ai/analyze-letter";

const MAX_FILE_BYTES = 20 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const auth = await authenticateAnyRequest(request);
  if (auth instanceof NextResponse) return auth;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Permintaan tidak sah. Sila hantar gambar sebagai FormData." },
      { status: 400 }
    );
  }

  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: "Sila pilih gambar surat atau bil dahulu." },
      { status: 400 }
    );
  }

  if (!file.type.startsWith("image/")) {
    return NextResponse.json(
      { error: "Fail mesti dalam format gambar (PNG, JPEG atau WebP)." },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "Gambar terlalu besar. Had ialah 20MB." },
      { status: 413 }
    );
  }

  try {
    const language = formData.get("language") === "en" ? "en" : "bm";
    const imageBase64 = await imageToBase64(file);
    const result = await analyzeLetter(imageBase64, undefined, language);
    return NextResponse.json(result);
  } catch (error) {
    console.error("Analyze letter error:", error);
    return NextResponse.json(
      { error: "Tidak dapat baca surat ini. Sila cuba gambar yang lebih jelas." },
      { status: 500 }
    );
  }
}
