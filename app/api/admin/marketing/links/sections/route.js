import { getSupabaseAdmin } from "@/lib/supabase";
import { period, fetchAll, countBy, localDay, jsonError } from "@/lib/marketing/links/server";
import { BIO_SECTIONS, START_PATHS } from "@/lib/marketing/links/bio";
import { BIO_SOCIALS } from "@/lib/marketing/links/shared";

export const dynamic = "force-dynamic";

const SUB_LISTS = { carta: "La carta", corpo: "Edición Corpo", "carta-corpo": "Las dos" };

// Qué se toca en la bio (/links) en el período: visitas, y por cada sección cuántos
// clicks y cuántas personas (únicas por día), con el % sobre las personas que la visitaron.
export async function GET(request) {
  try {
    const sp = new URL(request.url).searchParams;
    const { days, sinceIso } = period(sp.get("days"));
    const supabase = getSupabaseAdmin();

    const [rows, resources, posts, links] = await Promise.all([
      fetchAll(() =>
        supabase
          .from("mk_links_bio_events")
          .select("created_at, section, item, network, device, is_bot, visitor_hash")
          .gte("created_at", sinceIso)
      ),
      supabase.from("resources").select("slug, title"),
      supabase.from("blog_posts").select("slug, title"),
      supabase.from("mk_links_links").select("slug, title"),
    ]);

    const names = {
      ...Object.fromEntries((resources.data ?? []).map((r) => [r.slug, r.title])),
      ...Object.fromEntries((posts.data ?? []).map((p) => [p.slug, p.title])),
      ...Object.fromEntries((links.data ?? []).map((l) => [l.slug, l.title])),
      ...Object.fromEntries(START_PATHS.map((p) => [p.id, p.label])),
      ...Object.fromEntries(BIO_SOCIALS.map((s) => [s.id, s.label])),
      ...SUB_LISTS,
      todas: "Ver todas / todo",
      canal: "Canal",
    };

    const human = rows.filter((r) => !r.is_bot);
    const person = (r) => (r.visitor_hash ? `${localDay(r.created_at)}|${r.visitor_hash}` : null);
    const uniq = (list) => new Set(list.map(person).filter(Boolean)).size;

    const views = human.filter((r) => r.section === "vista");
    const viewers = uniq(views);

    const sections = BIO_SECTIONS.filter((s) => s.id !== "vista")
      .map((s) => {
        const list = human.filter((r) => r.section === s.id);
        const people = uniq(list);
        return {
          id: s.id,
          label: s.label,
          clicks: list.length,
          people,
          rate: viewers ? people / viewers : null,
          items: countBy(list, (r) => r.item)
            .slice(0, 8)
            .map((i) => ({ ...i, label: i.key ? names[i.key] || i.key : "—" })),
        };
      })
      .filter((s) => s.clicks > 0);

    const subs = sections.find((s) => s.id === "suscripcion");

    return Response.json({
      days,
      views: views.length,
      viewers,
      subscriptions: subs?.clicks ?? 0,
      subscribeRate: viewers && subs ? subs.people / viewers : null,
      bots: rows.length - human.length,
      sections,
      viewsByNetwork: countBy(views, (r) => r.network),
      viewsByDevice: countBy(views, (r) => r.device),
    });
  } catch (err) {
    return jsonError(err);
  }
}
