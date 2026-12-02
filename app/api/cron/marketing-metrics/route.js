import { getSupabaseAdmin } from "@/lib/supabase";
import { runSync } from "@/lib/marketing/metrics/sync";

export const dynamic = "force-dynamic";
export const revalidate = 0;
// Sin esto Next guarda en caché las lecturas de la base y el cron ve las cuentas
// como estaban antes (por ejemplo, Instagram "no conectada" aunque ya lo esté).
export const fetchCache = "force-no-store";
export const maxDuration = 60;

// Renueva los tokens que están por vencer, guarda los seguidores del día y
// actualiza las métricas de las publicaciones recientes de Instagram, Threads y
// YouTube. Si algo falla, avisa una vez (y cada 7 días si sigue): ver
// lib/marketing/metrics/alerts.js.
//
// Lo llaman dos relojes:
// - Supabase (pg_cron), dos veces por día (9:00 y 21:00 de Argentina), con el
//   header x-cron-token. El plan Hobby de Vercel no permite más de un cron por día.
// - Vercel, una vez por día (ver vercel.json), de respaldo.
// Correr de más no rompe nada: los seguidores se guardan uno por día (se pisa el
// valor del día) y las publicaciones se actualizan en su misma fila.

function vercelCronAuthorized(request) {
  const secret = process.env.CRON_SECRET;
  if (secret) return request.headers.get("authorization") === `Bearer ${secret}`;
  // Sin CRON_SECRET se acepta solo la llamada del cron de Vercel.
  return (request.headers.get("user-agent") || "").startsWith("vercel-cron");
}

/** Token del reloj de Supabase: vive en la tabla cron_tokens (solo service role). */
async function supabaseCronAuthorized(request, supabase) {
  const token = request.headers.get("x-cron-token");
  if (!token) return false;
  const { data } = await supabase.from("cron_tokens").select("token").eq("name", "marketing-metrics").maybeSingle();
  return Boolean(data?.token) && data.token === token;
}

export async function GET(request) {
  const supabase = getSupabaseAdmin();
  if (!vercelCronAuthorized(request) && !(await supabaseCronAuthorized(request, supabase))) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const result = await runSync(supabase);
    return Response.json({ ok: true, ...result });
  } catch (err) {
    console.error("marketing-metrics cron error:", err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
