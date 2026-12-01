import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const LISTS = new Set(["carta", "corpo"]);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// El aviso de Edición Corpo lo manda /api/cron/corpo-notify, que Supabase
// (pg_cron) llama cada hora al minuto 1. El mail sale en la primera de esas
// vueltas después de que se publica la nota.
const CRON_MINUTE = 1;

function corpoMailAt(publishAt) {
  const t = new Date(publishAt);
  if (Number.isNaN(t.getTime())) return null;
  const run = new Date(t);
  run.setUTCMinutes(CRON_MINUTE, 0, 0);
  if (run < t) run.setUTCHours(run.getUTCHours() + 1);
  return run.toISOString();
}

/**
 * Lo que el calendario de envíos necesita además de los broadcasts de Resend:
 * - corpo: notas del blog programadas (= Edición Corpo que va a salir) y avisos
 *   ya mandados.
 * - skips: días que Milo marcó como "no mando" para la carta o la corpo.
 * - entries: lo que Milo cargó a mano (ver ./entries y lib/calendar-entries.js).
 * - blocked: días bloqueados (no se publica ni se manda nada; ver ./blocked).
 * - content: piezas con fecha del calendario de contenido de Marketing (mk_content).
 */
export async function GET() {
  try {
    const supabase = getSupabaseAdmin();

    const [postsRes, notifRes, skipsRes, entriesRes, blockedRes, contentRes] = await Promise.all([
      supabase.from("blog_posts").select("slug, title, published, publish_at"),
      supabase.from("corpo_post_notifications").select("post_slug, sent_at, recipients"),
      supabase.from("newsletter_skip_days").select("day, list"),
      supabase.from("newsletter_calendar_entries").select("id, category, day, time, fields").order("day"),
      supabase.from("calendar_blocked_days").select("day, reason").order("day"),
      // Piezas del calendario de contenido de Marketing que tienen fecha
      supabase
        .from("mk_content")
        .select("id, title, network, format, status, scheduled_at, published_at, permalink")
        .not("scheduled_at", "is", null)
        .neq("status", "descartado"),
    ]);
    if (postsRes.error) throw new Error(postsRes.error.message);
    if (notifRes.error) throw new Error(notifRes.error.message);

    const posts = postsRes.data || [];
    const titleBySlug = Object.fromEntries(posts.map((p) => [p.slug, p.title]));
    const notified = new Set((notifRes.data || []).map((n) => n.post_slug));

    const corpo = [];
    // Programadas: todavía no se avisaron y tienen fecha de publicación
    for (const p of posts) {
      if (p.published || !p.publish_at || notified.has(p.slug)) continue;
      corpo.push({
        id: `corpo-${p.slug}`,
        list: "corpo",
        status: "scheduled",
        subject: p.title,
        slug: p.slug,
        publish_at: p.publish_at,
        when: corpoMailAt(p.publish_at),
      });
    }
    // Enviadas: solo las que llegaron a alguien (al crear la tabla se marcaron
    // todas las notas viejas como "avisadas" con 0 destinatarias)
    for (const n of notifRes.data || []) {
      if (!n.recipients) continue;
      corpo.push({
        id: `corpo-${n.post_slug}`,
        list: "corpo",
        status: "sent",
        subject: titleBySlug[n.post_slug] || n.post_slug,
        slug: n.post_slug,
        when: n.sent_at,
        recipients: n.recipients,
      });
    }

    // Si la tabla de días salteados todavía no existe, el calendario funciona igual
    const skips = skipsRes.error ? [] : skipsRes.data || [];
    // Lo mismo con lo cargado a mano (eventos, otras redes, etc.)
    const entries = entriesRes.error ? [] : entriesRes.data || [];
    return Response.json({
      corpo, skips, skipsAvailable: !skipsRes.error,
      entries, entriesAvailable: !entriesRes.error,
      blocked: blockedRes.error ? [] : blockedRes.data || [],
      blockedAvailable: !blockedRes.error,
      content: contentRes.error ? [] : contentRes.data || [],
    });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

/** Marca o desmarca un día como "no mando". Body: { day: "YYYY-MM-DD", list: "carta"|"corpo", skip: boolean } */
export async function POST(request) {
  const { day, list, skip } = await request.json().catch(() => ({}));
  if (!DAY_RE.test(day || "") || !LISTS.has(list)) {
    return Response.json({ error: "Día o lista inválidos" }, { status: 400 });
  }
  try {
    const supabase = getSupabaseAdmin();
    const { error } = skip
      ? await supabase.from("newsletter_skip_days").upsert({ day, list }, { onConflict: "day,list" })
      : await supabase.from("newsletter_skip_days").delete().eq("day", day).eq("list", list);
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
