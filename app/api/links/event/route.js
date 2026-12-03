import { createHash } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase";
import { rateLimit, getIp } from "@/lib/rate-limit";
import { deviceFromUA } from "@/lib/marketing/links/shared";
import { BIO_SECTION_IDS } from "@/lib/marketing/links/bio";

// Registra qué se toca en la bio (/links): la visita y cada click por sección.
// Lo manda BioTracker con sendBeacon; siempre responde 204 para no molestar a la página.

export const dynamic = "force-dynamic";

const ITEM_RE = /^[A-Za-z0-9_-]{1,80}$/;

function visitorHash(ip, ua) {
  if (!ip) return null;
  const salt = process.env.MK_LINKS_SALT || process.env.ADMIN_SESSION_SECRET || "databymilo";
  const day = new Date().toISOString().slice(0, 10);
  return createHash("sha256").update(`${ip}|${ua}|${day}|${salt}`).digest("hex").slice(0, 20);
}

const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function POST(request) {
  try {
    const ip = getIp(request) || "";
    if (!rateLimit(`bio-event:${ip}`, { max: 60, windowMs: 60_000 }).ok) return done();

    const body = await request.json().catch(() => null);
    const section = String(body?.s || "");
    if (!BIO_SECTION_IDS.includes(section)) return done();
    const item = ITEM_RE.test(String(body?.i || "")) ? String(body.i) : null;
    const fromParam = String(body?.f || "").toLowerCase();

    const h = request.headers;
    const ua = h.get("user-agent") || "";
    const device = deviceFromUA(ua);
    // El referer de este pedido es la bio misma: la red de origen la calcula la página (BioTracker).
    const network = /^[a-z0-9-]{2,20}$/.test(fromParam) ? fromParam : null;

    const { error } = await getSupabaseAdmin().from("mk_links_bio_events").insert({
      section,
      item,
      network,
      device,
      is_bot: device === "bot",
      visitor_hash: visitorHash(ip, ua),
    });
    if (error) console.error("bio event:", error.message);
  } catch (err) {
    console.error("bio event:", err.message);
  }
  return done();
}
