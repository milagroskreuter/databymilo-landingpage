import { Resend } from "resend";
import { rateLimit, getIp } from "@/lib/rate-limit";
import { getSupabaseAdmin } from "@/lib/supabase";
import { subscribeCarta, cleanFirstName, EMAIL_RE } from "@/lib/carta";
import { listUnsubUrl } from "@/lib/lists";
import { esc, notifyAdmin, SITE_URL } from "@/lib/notify";

export const dynamic = "force-dynamic";

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const FROM = "Milo · Data by Milo <hola@databymilo.me>";

function absoluteUrl(href) {
  return /^https?:\/\//i.test(href) ? href : `${SITE_URL}${href.startsWith("/") ? "" : "/"}${href}`;
}

function resourceEmailHtml({ title, url, email, firstName }) {
  const greeting = firstName ? `Hola, ${esc(firstName)}` : "Hola";
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)}</title>
</head>
<body style="margin:0;padding:0;background:#fdf5ec;font-family:Georgia,'Times New Roman',serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#fdf5ec;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;">

        <tr><td style="background:#8b1a4a;border-radius:12px 12px 0 0;padding:28px 40px;text-align:center;">
          <div style="font-family:Georgia,serif;font-style:italic;font-size:13px;letter-spacing:.18em;text-transform:uppercase;color:#f2b7d1;margin-bottom:8px;">Data by Milo</div>
          <div style="font-family:Georgia,serif;font-style:italic;font-weight:700;font-size:15px;color:rgba(253,245,236,.7);letter-spacing:.06em;">la biblioteca · tu recurso</div>
        </td></tr>

        <tr><td style="background:#fffcf6;border:1px solid rgba(139,26,74,.1);border-top:none;padding:40px 40px 32px;">
          <p style="font-family:Georgia,serif;font-style:italic;font-size:19px;color:#1a0a10;margin:0 0 20px;line-height:1.4;">${greeting} ✦</p>
          <p style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#3d1a2a;line-height:1.7;margin:0 0 20px;">Acá tenés lo que pediste:</p>
          <p style="font-family:Georgia,serif;font-style:italic;font-weight:700;font-size:26px;color:#8b1a4a;margin:0 0 24px;line-height:1.2;">${esc(title)}</p>

          <table cellpadding="0" cellspacing="0" style="margin:0 0 28px;">
            <tr><td style="background:#8b1a4a;border-radius:999px;padding:14px 32px;">
              <a href="${url}" style="font-family:Arial,Helvetica,sans-serif;font-weight:700;font-size:14px;color:#fdf5ec;text-decoration:none;letter-spacing:.04em;">Descargar el PDF &rarr;</a>
            </td></tr>
          </table>

          <p style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#3d1a2a;line-height:1.7;margin:0 0 12px;">
            Además, ya estás en <strong>La carta del domingo</strong>: cada domingo te escribo sobre data, carrera y las cosas que no
            cuento en redes. Si algo de lo que leas te sirve (o no), respondeme este mail, que lo leo yo.
          </p>
          <p style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#a07080;line-height:1.6;margin:0 0 32px;">
            Guardá este mail: el link de descarga queda acá por si lo necesitás de nuevo.
          </p>

          <hr style="border:none;border-top:1px dashed rgba(139,26,74,.2);margin:0 0 24px;" />
          <p style="font-family:Georgia,serif;font-style:italic;font-size:36px;color:#8b1a4a;margin:0 0 4px;line-height:1;">milo</p>
          <p style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#a07080;margin:0;">Data by Milo · <a href="${SITE_URL}" style="color:#8b1a4a;text-decoration:none;">databymilo.me</a></p>
        </td></tr>

        <tr><td style="background:#f5e6d8;border-radius:0 0 12px 12px;padding:18px 40px;text-align:center;">
          <p style="font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#a07080;margin:0;line-height:1.6;">
            Recibís este mail porque pediste “${esc(title)}” en databymilo.me y te sumaste a La carta del domingo.<br/>
            <a href="${listUnsubUrl(email, "carta")}" style="color:#8b1a4a;text-decoration:underline;">Cancelar suscripción</a>
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function resourceEmailText({ title, url, firstName }) {
  return [
    `${firstName ? `Hola, ${firstName}` : "Hola"} ✦`,
    "",
    `Acá tenés lo que pediste: ${title}`,
    `Descargalo acá: ${url}`,
    "",
    "Además, ya estás en La carta del domingo: cada domingo te escribo sobre data, carrera y las cosas que no cuento en redes.",
    "",
    "milo · databymilo.me",
  ].join("\n");
}

/** Suma la etiqueta "recurso:<slug>" al contacto (para saber de qué recurso vino). */
async function tagContact(supabase, email, slug) {
  const tag = `recurso:${slug}`;
  const { data } = await supabase.from("contact_tags").select("tags").eq("email", email).maybeSingle();
  const tags = data?.tags || [];
  if (tags.includes(tag)) return;
  const { error } = await supabase
    .from("contact_tags")
    .upsert({ email, tags: [...tags, tag], updated_at: new Date().toISOString() }, { onConflict: "email" });
  if (error) throw new Error(error.message);
}

/**
 * Pedido de un recurso gratis: suma el mail a La carta del domingo, lo etiqueta
 * con el recurso y le manda el PDF por mail. Si ya estaba suscripta, además
 * devuelve el link para que lo baje al toque.
 * Body: { slug, email, name? }
 */
export async function POST(request) {
  const { ok } = rateLimit(`pedir-recurso:${getIp(request)}`, { max: 5, windowMs: 60_000 });
  if (!ok) return Response.json({ error: "Demasiados intentos, esperá un minuto." }, { status: 429 });

  const body = await request.json().catch(() => null);
  const slug = typeof body?.slug === "string" ? body.slug : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const firstName = cleanFirstName(body?.name);

  if (!SLUG_RE.test(slug) || slug.length > 80) {
    return Response.json({ error: "Recurso inválido" }, { status: 400 });
  }
  if (!EMAIL_RE.test(email)) {
    return Response.json({ error: "Ese email no parece válido." }, { status: 400 });
  }
  // Que nadie use el formulario para llenarle la casilla a otra persona
  if (!rateLimit(`pedir-recurso-mail:${email}`, { max: 4, windowMs: 60 * 60_000 }).ok) {
    return Response.json({ error: "Ya te mandamos varios mails hace un rato. Revisá tu bandeja (y spam)." }, { status: 429 });
  }

  let supabase;
  let resource;
  try {
    supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from("resources")
      .select("slug, title, href, is_paid, download_count")
      .eq("slug", slug)
      .maybeSingle();
    resource = data;
  } catch (err) {
    console.error("pedir recurso: supabase", err);
    return Response.json({ error: "Ups, algo se enredó. Probá de nuevo." }, { status: 500 });
  }
  if (!resource || resource.is_paid || !resource.href) {
    return Response.json({ error: "Ese recurso no está disponible." }, { status: 404 });
  }

  const resend = new Resend(process.env.RESEND_API_KEY);
  let status;
  try {
    status = await subscribeCarta(resend, email, firstName);
  } catch (err) {
    console.error("pedir recurso: alta carta", err);
    return Response.json({ error: "No pude sumarte a la carta. Probá de nuevo." }, { status: 500 });
  }

  const url = absoluteUrl(resource.href);
  const { error: mailError } = await resend.emails.send({
    from: FROM,
    to: email,
    subject: `✦ Tu recurso: ${resource.title}`,
    html: resourceEmailHtml({ title: resource.title, url, email, firstName }),
    text: resourceEmailText({ title: resource.title, url, firstName }),
    headers: { "List-Unsubscribe": `<${listUnsubUrl(email, "carta")}>` },
  });
  if (mailError) console.error("pedir recurso: mail", mailError);

  // Lo que sigue es para Milo: si falla, la persona igual recibe su recurso.
  await Promise.allSettled([
    tagContact(supabase, email, slug),
    supabase.from("resources").update({ download_count: (resource.download_count || 0) + 1 }).eq("slug", slug),
    status !== "existing" &&
      notifyAdmin({
        type: "subscribe",
        title: `${status === "resubscribed" ? "Volvió a suscribirse" : "Nueva suscripción"} por un recurso: ${email}`,
        body: [firstName ? `Nombre: ${firstName}` : null, `Recurso: ${resource.title}`, "Lista: La carta del domingo"]
          .filter(Boolean)
          .join("\n"),
        metadata: { email, name: firstName || null, lists: ["carta"], statuses: { carta: status }, resource: slug },
      }),
  ]);

  // Quien ya estaba en la carta lo baja al toque. Si el mail no salió, también
  // se lo damos directo para que no se quede sin el recurso.
  const giveLink = status === "existing" || Boolean(mailError);
  return Response.json(
    { ok: true, status, mailed: !mailError, ...(giveLink && { href: resource.href }) },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET() {
  return Response.json({ error: "Method not allowed" }, { status: 405 });
}
