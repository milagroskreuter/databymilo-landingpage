// Alta en La carta del domingo (audiencia de Resend). La usan el formulario de
// suscripción y el de descarga de recursos.

export const CARTA_AUDIENCE_ID =
  process.env.RESEND_AUDIENCE_ID ?? "5d28eac4-182a-4bc6-9a9a-5d2a7028ea89";

/**
 * Suma el mail a la carta. Devuelve "new", "resubscribed" (se había dado de
 * baja y vuelve) o "existing" (ya estaba; no se toca nada).
 */
export async function subscribeCarta(resend, email, firstName) {
  // Resend hace "upsert" al crear, así que primero miramos si ya existía
  // para poder distinguir una suscripción nueva de un reenvío del formulario.
  let status = "new";
  try {
    const { data: existing } = await resend.contacts.get({ audienceId: CARTA_AUDIENCE_ID, email });
    if (existing?.id) status = existing.unsubscribed ? "resubscribed" : "existing";
  } catch {}

  if (status === "existing") return status;

  const { error } = await resend.contacts.create({
    email,
    firstName: firstName || undefined,
    audienceId: CARTA_AUDIENCE_ID,
    unsubscribed: false,
  });
  if (error) throw new Error(error.message || "Resend contact error");
  return status;
}

/** Limpia el nombre que escribe la persona: termina dentro de mails nuestros. */
export function cleanFirstName(value) {
  return typeof value === "string"
    ? value.replace(/[<>{}\u0000-\u001f]/g, "").replace(/https?:\/\/\S+/gi, "").trim().slice(0, 80)
    : undefined;
}

export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,63}$/;
