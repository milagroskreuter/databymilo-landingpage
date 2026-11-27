// Página de Facebook: publicaciones programadas en Meta Business Suite.
// Instagram no expone lo programado por API; como Facebook e Instagram se programan
// juntos desde Business Suite, lo programado en la página sirve para ver los dos.
//
// El token que se pega puede ser de usuario, de usuario del sistema o de la página:
// - usuario / usuario del sistema → /me/accounts devuelve las páginas con su token propio.
// - página → /me es la página misma.
// Un token de página sacado de un usuario del sistema (o de un token de usuario largo) no vence.
import { FB_GRAPH } from "./config";
import { fetchJson, qs } from "./http";

/** Devuelve las páginas a las que da acceso el token: [{ id, name, access_token }]. */
export async function pagesForToken(token) {
  try {
    const r = await fetchJson(`${FB_GRAPH}/me/accounts?${qs({ fields: "id,name,access_token", limit: 100, access_token: token })}`);
    const pages = (r?.data || []).filter((p) => p.id && p.access_token);
    if (pages.length) return pages.map((p) => ({ id: String(p.id), name: p.name || null, access_token: p.access_token }));
  } catch {
    // un token de página no tiene /me/accounts: se prueba como página
  }
  const me = await fetchJson(`${FB_GRAPH}/me?${qs({ fields: "id,name", access_token: token })}`);
  return [{ id: String(me.id), name: me.name || null, access_token: token }];
}

function toIso(t) {
  if (t === null || t === undefined || t === "") return null;
  const n = Number(t);
  const d = Number.isFinite(n) ? new Date(n * 1000) : new Date(t);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Publicaciones programadas de la página, ordenadas por fecha de salida. */
export async function scheduledPosts(pageId, pageToken) {
  let page = await fetchJson(
    `${FB_GRAPH}/${pageId}/scheduled_posts?${qs({
      fields: "id,message,scheduled_publish_time,created_time,full_picture,permalink_url",
      limit: 100,
      access_token: pageToken,
    })}`
  );
  const all = [...(page?.data || [])];
  for (let i = 0; i < 5 && page?.paging?.next; i++) {
    page = await fetchJson(page.paging.next);
    all.push(...(page?.data || []));
  }
  return all
    .map((p) => ({
      id: String(p.id),
      message: p.message || "",
      when: toIso(p.scheduled_publish_time),
      picture: p.full_picture || null,
      permalink: p.permalink_url || null,
    }))
    .filter((p) => p.when)
    .sort((a, b) => a.when.localeCompare(b.when));
}
