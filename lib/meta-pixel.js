// Pixel de Meta (Facebook/Instagram Ads). El ID sale de NEXT_PUBLIC_META_PIXEL_ID:
// si no está cargado, no se carga nada y estas funciones no hacen nada.
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "";

// Manda un evento estándar de Meta (PageView, Lead, ViewContent, InitiateCheckout…).
export function fbqTrack(event, params) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  try {
    if (params) window.fbq("track", event, params);
    else window.fbq("track", event);
  } catch {}
}
