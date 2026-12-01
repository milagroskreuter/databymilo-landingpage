import { fbqTrack } from "../../lib/meta-pixel";

// Marca en el navegador que esta persona ya se suscribió desde cualquier
// formulario, para no mostrarle después el popup pidiéndole lo mismo.
// También le avisa al pixel de Meta que hubo un Lead (suscripción o recurso gratis).
export function markSubscribed() {
  try {
    localStorage.setItem("popup_subscribed", "1");
  } catch {}
  fbqTrack("Lead");
}
