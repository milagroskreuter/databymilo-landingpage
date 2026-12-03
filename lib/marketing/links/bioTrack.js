// Cuenta qué se toca en la bio (/links). Solo en la página pública: ni en la vista
// previa del admin ni con ?preview. Usa sendBeacon para no demorar los links.
let source = "";

export function setBioSource(from) {
  source = from || "";
}

export function getBioSource() {
  return source;
}

function isLiveBio() {
  try {
    const { pathname, search } = window.location;
    return pathname.replace(/\/$/, "") === "/links" && !new URLSearchParams(search).has("preview");
  } catch {
    return false;
  }
}

export function trackBio(section, item) {
  if (typeof window === "undefined" || !isLiveBio()) return;
  try {
    const body = JSON.stringify({ s: section, i: item || undefined, f: source || undefined });
    const blob = new Blob([body], { type: "application/json" });
    if (!navigator.sendBeacon?.("/api/links/event", blob)) {
      fetch("/api/links/event", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
    }
  } catch {}
}
