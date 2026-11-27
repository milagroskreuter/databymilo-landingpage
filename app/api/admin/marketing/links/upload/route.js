import { getSupabaseAdmin } from "@/lib/supabase";
import { PUBLIC_BUCKET, publicPhotoUrl, uploadImage } from "@/lib/marketing/community/shared";
import { jsonError } from "@/lib/marketing/links/server";

export const dynamic = "force-dynamic";

// POST (multipart, campo "file") → sube la foto de perfil o el fondo de /links al
// bucket público y devuelve su URL. El editor achica la imagen antes de mandarla.
export async function POST(request) {
  try {
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!file || typeof file === "string") {
      return Response.json({ error: "No llegó ninguna imagen" }, { status: 400 });
    }
    const path = await uploadImage(getSupabaseAdmin(), file, {
      bucket: PUBLIC_BUCKET,
      folder: "bio",
      maxBytes: 4 * 1024 * 1024,
    });
    if (!path) return Response.json({ error: "La imagen está vacía" }, { status: 400 });
    return Response.json({ url: publicPhotoUrl(path) });
  } catch (err) {
    const msg = String(err?.message || "");
    if (/imagen|pesa|archivo/i.test(msg)) return Response.json({ error: msg }, { status: 400 });
    return jsonError(err);
  }
}
