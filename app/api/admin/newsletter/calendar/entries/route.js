import { getSupabaseAdmin } from "@/lib/supabase";
import { cleanEntry } from "@/lib/calendar-entries";

export const dynamic = "force-dynamic";

const TABLE = "newsletter_calendar_entries";
const COLUMNS = "id, category, day, time, fields";
const UUID_RE = /^[0-9a-f-]{36}$/i;

/** Crea (sin id) o actualiza (con id) algo cargado a mano. Body: { id?, category, day, time?, fields } */
export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const { entry, error } = cleanEntry(body);
  if (error) return Response.json({ error }, { status: 400 });
  if (body.id && !UUID_RE.test(body.id)) return Response.json({ error: "id inválido" }, { status: 400 });

  try {
    const supabase = getSupabaseAdmin();
    const q = body.id
      ? supabase.from(TABLE).update({ ...entry, updated_at: new Date().toISOString() }).eq("id", body.id)
      : supabase.from(TABLE).insert(entry);
    const { data, error: dbError } = await q.select(COLUMNS).single();
    if (dbError) throw new Error(dbError.message);
    return Response.json({ entry: data });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

/** Borra algo cargado a mano. ?id=<uuid> */
export async function DELETE(request) {
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!UUID_RE.test(id)) return Response.json({ error: "id inválido" }, { status: 400 });
  try {
    const { error } = await getSupabaseAdmin().from(TABLE).delete().eq("id", id);
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
