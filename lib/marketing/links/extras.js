// Contenido automático de /links: la última nota de Edición Corpo, la próxima carta
// del domingo programada en Resend, los últimos recursos y los videos de YouTube.
// Cada parte se carga por separado: si una falla, el resto de la página sigue.
import { unstable_cache } from "next/cache";
import { Resend } from "resend";
import { getSupabaseAdmin } from "@/lib/supabase";
import { CARTA_AUDIENCE_ID } from "@/lib/carta";
import { YT_API } from "@/lib/marketing/metrics/config";
import { dateRange, vaFetch } from "@/lib/vercel-analytics";
import { LINKS_TAG } from "./data";
import { START_PATHS } from "./bio";

const RESOURCES_PER_GROUP = 3;
// Las guías pagas van de a dos por fila: hasta 4 para que la grilla cierre pareja.
const PAID_MAX = 4;
const TOP_POSTS = 3;
const TOP_POSTS_DAYS = 30;
const VIDEOS_MAX = 8;

export const EMPTY_EXTRAS = {
  latestPost: null,
  nextCarta: null,
  freeResources: [],
  paidResources: [],
  startPaths: [],
  topPosts: [],
  youtube: { url: "", videos: [] },
};

function hasDb() {
  return !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);
}

async function loadLatestPost(supabase) {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("blog_posts")
    .select("slug, title, excerpt, cover_image, date")
    // Mismo criterio que el blog: publicada o con la fecha programada ya pasada.
    .or(`published.eq.true,and(published.eq.false,publish_at.lte.${now})`)
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    slug: data.slug,
    title: data.title,
    excerpt: data.excerpt || "",
    cover: data.cover_image || "",
    date: data.date || null,
  };
}

async function loadResources(supabase) {
  const { data, error } = await supabase
    .from("resources")
    .select("slug, title, type, pages, description, color, href, is_paid, created_at, sort_order")
    .order("created_at", { ascending: false })
    // Si se cargaron juntos, el último del orden manual cuenta como el más nuevo.
    .order("sort_order", { ascending: false });
  if (error) throw new Error(error.message);
  const toItem = (r) => ({
    slug: r.slug,
    title: r.title,
    type: r.type || "",
    pages: r.pages || "",
    desc: r.description || "",
    color: r.color || "#fadbe8",
  });
  const all = data ?? [];
  const bySlug = Object.fromEntries(all.map((r) => [r.slug, r]));
  const startPaths = START_PATHS.map((p) => ({
    id: p.id,
    label: p.label,
    hint: p.hint,
    items: p.slugs
      .map((slug) => bySlug[slug])
      .filter((r) => r && (r.is_paid || r.href))
      .map((r) => ({ ...toItem(r), isPaid: !!r.is_paid })),
  })).filter((p) => p.items.length > 0);
  return {
    startPaths,
    // Los gratis sin archivo todavía no se pueden descargar: no se muestran.
    free: all.filter((r) => !r.is_paid && r.href).slice(0, RESOURCES_PER_GROUP).map(toItem),
    paid: all.filter((r) => r.is_paid).slice(0, PAID_MAX).map(toItem),
  };
}

/** Las notas más visitadas del último mes (Vercel Analytics), sin la última nota. */
async function loadTopPosts(supabase, latestSlug) {
  const token = process.env.VERCEL_API_TOKEN;
  if (!token) return [];
  const json = await vaFetch(
    "/visits/aggregate",
    { ...dateRange(TOP_POSTS_DAYS), by: "requestPath", limit: "200" },
    token,
    // La página se regenera sola: un fetch no-store la rompería (Dynamic server usage).
    { next: { revalidate: 3600 } }
  );
  const views = new Map();
  for (const row of json?.data ?? []) {
    const m = /^\/blog\/([a-z0-9-]+)\/?$/.exec(String(row.requestPath || ""));
    if (!m || m[1] === latestSlug) continue;
    views.set(m[1], (views.get(m[1]) || 0) + Number(row.pageviews || row.visitors || 0));
  }
  const ranked = [...views.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP_POSTS * 3).map(([slug]) => slug);
  if (ranked.length === 0) return [];
  const now = new Date().toISOString();
  // Solo notas que existen y están publicadas (una visita vieja a una nota borrada no cuenta).
  const { data, error } = await supabase
    .from("blog_posts")
    .select("slug, title")
    .in("slug", ranked)
    .or(`published.eq.true,and(published.eq.false,publish_at.lte.${now})`);
  if (error) throw new Error(error.message);
  const title = Object.fromEntries((data ?? []).map((p) => [p.slug, p.title]));
  return ranked.filter((slug) => title[slug]).slice(0, TOP_POSTS).map((slug) => ({ slug, title: title[slug] }));
}

/** La carta programada más próxima (solo el asunto y la fecha: es el spoiler). */
async function loadNextCarta() {
  if (!process.env.RESEND_API_KEY) return null;
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { data, error } = await resend.broadcasts.list();
  if (error) throw new Error(error.message);
  const now = Date.now();
  const next = (data?.data ?? [])
    .filter((b) => b.status === "scheduled" && b.scheduled_at && new Date(b.scheduled_at).getTime() > now)
    .filter((b) => {
      const target = b.audience_id || b.segment_id;
      return !target || target === CARTA_AUDIENCE_ID;
    })
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))[0];
  if (!next) return null;
  const { data: detail } = await resend.broadcasts.get(next.id);
  const subject = (detail?.subject || next.name || "").trim();
  if (!subject) return null;
  return { subject, scheduledAt: next.scheduled_at };
}

async function loadYoutube(supabase) {
  const { data: account } = await supabase
    .from("mk_social_accounts")
    .select("handle, external_id")
    .eq("network", "youtube")
    .maybeSingle();
  const channelId = account?.external_id || process.env.YOUTUBE_CHANNEL_ID || "";
  const handle = account?.handle && account.handle.startsWith("@") ? account.handle : "";
  const url = handle
    ? `https://www.youtube.com/${handle}`
    : channelId
      ? `https://www.youtube.com/channel/${channelId}`
      : "";

  let videos = [];
  if (/^UC[A-Za-z0-9_-]{22}$/.test(channelId) && process.env.YOUTUBE_API_KEY) {
    // La lista de subidas de un canal es su id con "UU" en vez de "UC".
    const params = new URLSearchParams({
      part: "snippet",
      playlistId: `UU${channelId.slice(2)}`,
      maxResults: String(VIDEOS_MAX),
      key: process.env.YOUTUBE_API_KEY,
    });
    // Sin no-store: la página se regenera sola cada 5 minutos y no admite fetch dinámicos.
    const res = await fetch(`${YT_API}/playlistItems?${params}`, { next: { revalidate: 300 } });
    // Un canal sin videos no tiene lista de subidas: YouTube responde 404.
    if (res.ok) {
      const json = await res.json();
      videos = (json.items ?? [])
        .map((i) => {
          const s = i.snippet || {};
          const id = s.resourceId?.videoId;
          if (!id || s.title === "Private video" || s.title === "Deleted video") return null;
          const t = s.thumbnails || {};
          return {
            id,
            title: s.title || "",
            thumb: (t.medium || t.high || t.default)?.url || `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
            publishedAt: s.publishedAt || null,
          };
        })
        .filter(Boolean);
    } else if (res.status !== 404) {
      throw new Error(`YouTube ${res.status}`);
    }
  }
  return { url, videos };
}

function settled(result, label, fallback) {
  if (result.status === "fulfilled") return result.value ?? fallback;
  console.error(`links extras (${label}):`, result.reason?.message || result.reason);
  return fallback;
}

/** Todo lo automático de la página /links. Se refresca cada 5 minutos. */
export const getBioExtras = unstable_cache(
  async () => {
    if (!hasDb()) return EMPTY_EXTRAS;
    const supabase = getSupabaseAdmin();
    const [post, resources, carta, youtube] = await Promise.allSettled([
      loadLatestPost(supabase),
      loadResources(supabase),
      loadNextCarta(),
      loadYoutube(supabase),
    ]);
    const latestPost = settled(post, "nota", null);
    // Lo más leído va después porque no repite la última nota.
    const [top] = await Promise.allSettled([loadTopPosts(supabase, latestPost?.slug)]);
    const res = settled(resources, "recursos", { free: [], paid: [], startPaths: [] });
    return {
      latestPost,
      nextCarta: settled(carta, "carta", null),
      freeResources: res.free,
      paidResources: res.paid,
      startPaths: res.startPaths ?? [],
      topPosts: settled(top, "más leído", []),
      youtube: settled(youtube, "youtube", EMPTY_EXTRAS.youtube),
    };
  },
  ["mk-links-bio-extras"],
  { revalidate: 300, tags: [LINKS_TAG] }
);
