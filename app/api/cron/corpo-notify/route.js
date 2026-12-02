import { getSupabaseAdmin } from "@/lib/supabase";
import { notifyNewPost } from "@/lib/corpo";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store"; // si no, Next sirve lecturas viejas de la base

// Revisa las notas programadas: cuando llega su fecha pasan a estar visibles
// solas, sin que nadie "publique", así que acá se detectan y se avisa a Edición
// Corpo. notifyNewPost es idempotente: nunca avisa dos veces la misma nota.
//
// Lo llaman dos relojes:
// - Supabase (pg_cron), cada hora al minuto 1, con el header x-cron-token. Es el
//   que hace que el aviso salga a la hora de la nota (el plan Hobby de Vercel no
//   permite crons más seguidos que uno por día).
// - Vercel, una vez por día (ver vercel.json), de respaldo.

function vercelCronAuthorized(request) {
  const secret = process.env.CRON_SECRET;
  if (secret) return request.headers.get("authorization") === `Bearer ${secret}`;
  // Sin CRON_SECRET se acepta solo la llamada del cron de Vercel. El endpoint es
  // idempotente, así que lo peor que puede pasar es adelantar un aviso pendiente.
  return (request.headers.get("user-agent") || "").startsWith("vercel-cron");
}

/** Token del reloj de Supabase: vive en la tabla cron_tokens (solo service role). */
async function supabaseCronAuthorized(request, supabase) {
  const token = request.headers.get("x-cron-token");
  if (!token) return false;
  const { data } = await supabase.from("cron_tokens").select("token").eq("name", "corpo-notify").maybeSingle();
  return Boolean(data?.token) && data.token === token;
}

export async function GET(request) {
  const supabase = getSupabaseAdmin();
  if (!vercelCronAuthorized(request) && !(await supabaseCronAuthorized(request, supabase))) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const now = new Date().toISOString();

    const { data: posts, error } = await supabase
      .from("blog_posts")
      .select("slug, title, excerpt, cover_image, published, publish_at")
      .or(`published.eq.true,and(publish_at.not.is.null,publish_at.lte.${now})`);
    if (error) throw new Error(error.message);

    const { data: done } = await supabase.from("corpo_post_notifications").select("post_slug");
    const doneSet = new Set((done ?? []).map((d) => d.post_slug));

    const pending = (posts ?? []).filter((p) => !doneSet.has(p.slug));
    const results = [];
    for (const post of pending) {
      results.push({ slug: post.slug, ...(await notifyNewPost(post)) });
    }

    return Response.json({ ok: true, checked: posts?.length ?? 0, processed: results });
  } catch (err) {
    console.error("corpo-notify cron error:", err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
