// Contenido automático de /links: la última nota de Edición Corpo, la próxima carta
// del domingo programada en Resend, los últimos recursos y los videos de YouTube.
// Cada parte se carga por separado: si una falla, el resto de la página sigue.
import { unstable_cache } from "next/cache";
import { Resend } from "resend";
import { getSupabaseAdmin } from "@/lib/supabase";
import { CARTA_AUDIENCE_ID } from "@/lib/carta";
import { YT_API } from "@/lib/marketing/metrics/config";
import { LINKS_TAG } from "./data";

const RESOURCES_PER_GROUP = 3;
// Las guías pagas van de a dos por fila: hasta 4 para que la grilla cierre pareja.
const PAID_MAX = 4;
const VIDEOS_MAX = 8;

export const EMPTY_EXTRAS = {
  latestPost: null,
  nextCarta: null,
  freeResources: [],
  paidResources: [],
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
  return {
    // Los gratis sin archivo todavía no se pueden descargar: no se muestran.
    free: all.filter((r) => !r.is_paid && r.href).slice(0, RESOURCES_PER_GROUP).map(toItem),
    paid: all.filter((r) => r.is_paid).slice(0, PAID_MAX).map(toItem),
  };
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
    const res = await fetch(`${YT_API}/playlistItems?${params}`, { cache: "no-store" });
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
    const res = settled(resources, "recursos", { free: [], paid: [] });
    return {
      latestPost: settled(post, "nota", null),
      nextCarta: settled(carta, "carta", null),
      freeResources: res.free,
      paidResources: res.paid,
      youtube: settled(youtube, "youtube", EMPTY_EXTRAS.youtube),
    };
  },
  ["mk-links-bio-extras"],
  { revalidate: 300, tags: [LINKS_TAG] }
);
