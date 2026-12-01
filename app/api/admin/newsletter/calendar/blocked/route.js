import { getSupabaseAdmin } from "@/lib/supabase";
import { addDaysKey, diffDaysKey } from "@/lib/marketing/content/dates";

export const dynamic = "force-dynamic";

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 92; // un rango de hasta 3 meses

/**
 * Bloquea o desbloquea días del calendario (ese día no se publica ni se manda nada).
 * Body: { from: "YYYY-MM-DD", to?: "YYYY-MM-DD", blocked: boolean, reason?: string }
 * Devuelve los días que quedaron bloqueados en el rango.
 */
export async function POST(request) {
  const { from, to, blocked, reason } = await request.json().catch(() => ({}));
  const end = to || from;
  if (!DAY_RE.test(from || "") || !DAY_RE.test(end || "")) {
    return Response.json({ error: "Fechas inválidas" }, { status: 400 });
  }
  const span = diffDaysKey(from, end);
  if (span < 0) return Response.json({ error: "La fecha “hasta” es anterior a “desde”" }, { status: 400 });
  if (span >= MAX_DAYS) return Response.json({ error: "Bloqueá como mucho 3 meses de una vez" }, { status: 400 });

  const days = [];
  for (let k = from; k <= end; k = addDaysKey(k, 1)) days.push(k);

  try {
    const supabase = getSupabaseAdmin();
    if (blocked) {
      const why = typeof reason === "string" && reason.trim() ? reason.trim().slice(0, 200) : null;
      const { error } = await supabase
        .from("calendar_blocked_days")
        .upsert(days.map((day) => ({ day, reason: why })), { onConflict: "day" });
      if (error) throw new Error(error.message);
      return Response.json({ blocked: days.map((day) => ({ day, reason: why })) });
    }
    const { error } = await supabase.from("calendar_blocked_days").delete().gte("day", from).lte("day", end);
    if (error) throw new Error(error.message);
    return Response.json({ unblocked: days });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
