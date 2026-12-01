// Pixel de Meta (Facebook/Instagram Ads). El ID es público (se ve en el código de
// la página), así que va fijo acá; NEXT_PUBLIC_META_PIXEL_ID lo pisa si hace falta.
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "1366387761085947";

// Manda un evento estándar de Meta (PageView, Lead, ViewContent, InitiateCheckout…).
export function fbqTrack(event, params) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  try {
    if (params) window.fbq("track", event, params);
    else window.fbq("track", event);
  } catch {}
}
