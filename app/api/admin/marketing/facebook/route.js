import { getSupabaseAdmin } from "@/lib/supabase";
import { getAccount, saveAccount } from "@/lib/marketing/metrics/store";
import { pagesForToken, scheduledPosts } from "@/lib/marketing/metrics/facebook";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const NETWORK = "facebook";

// GET → estado de la conexión + publicaciones programadas en la página. Nunca devuelve el token.
export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const account = await getAccount(supabase, NETWORK);
    if (!account?.access_token || !account?.external_id) return Response.json({ connected: false, posts: [] });

    const page = { id: account.external_id, name: account.handle || null };
    try {
      const posts = await scheduledPosts(account.external_id, account.access_token);
      return Response.json({ connected: true, page, posts });
    } catch (err) {
      return Response.json({ connected: true, page, posts: [], error: `Meta no devolvió lo programado: ${err.message}` });
    }
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

// POST { token, pageId? } → guarda el token de la página. Si el token da acceso a varias
// páginas y no se eligió ninguna, devuelve la lista para elegir.
export async function POST(request) {
  try {
    const body = await request.json();
    const token = String(body?.token || "").trim();
    const pageId = body?.pageId ? String(body.pageId) : null;
    if (token.length < 30 || /\s/.test(token)) {
      return Response.json({ error: "Pegá el token completo, sin espacios ni saltos de línea" }, { status: 400 });
    }

    let pages;
    try {
      pages = await pagesForToken(token);
    } catch (err) {
      return Response.json({ error: `Meta no aceptó el token: ${err.message}` }, { status: 400 });
    }

    let page = pageId ? pages.find((p) => p.id === pageId) : pages.length === 1 ? pages[0] : null;
    if (!page) {
      return Response.json({ choose: true, pages: pages.map((p) => ({ id: p.id, name: p.name })) });
    }

    // Se prueba antes de guardar, para avisar si falta algún permiso.
    let posts;
    try {
      posts = await scheduledPosts(page.id, page.access_token);
    } catch (err) {
      return Response.json(
        { error: `El token sirve pero no deja leer lo programado de "${page.name || page.id}": ${err.message}` },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const now = new Date().toISOString();
    await saveAccount(
      supabase,
      NETWORK,
      { access_token: page.access_token, token_expires_at: null, handle: page.name, external_id: page.id, connected_at: now },
      { token_issued_at: now }
    );
    return Response.json({ connected: true, page: { id: page.id, name: page.name }, posts });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

// DELETE → desconecta la página (borra el token).
export async function DELETE() {
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("mk_social_accounts").delete().eq("network", NETWORK);
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
