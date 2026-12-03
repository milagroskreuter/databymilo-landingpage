"use client";
import { useEffect } from "react";
import { hostToNetwork, refererHost } from "@/lib/marketing/links/shared";
import { setBioSource, trackBio } from "@/lib/marketing/links/bioTrack";

// Pasa la red de origen a cada botón (/go/<slug>?via=bio&from=<red>) y a los links
// directos al sitio (utm_source=<red>), para que el click quede atribuido. La red sale de ?from= en el link de la bio
// (ej. databymilo.me/links?from=instagram) o, si no está, del referer.
export default function BioTracker() {
  useEffect(() => {
    let from = "";
    let preview = false;
    try {
      const params = new URLSearchParams(window.location.search);
      preview = params.has("preview");
      const q = params.get("from") || "";
      from = /^[a-z0-9-]{2,20}$/.test(q.toLowerCase()) ? q.toLowerCase() : "";
      if (!from) from = hostToNetwork(refererHost(document.referrer)) || "";
    } catch {}
    // Visita y clicks por sección (los elementos con data-bio-sec), para el admin.
    setBioSource(from);
    trackBio("vista");
    const onClick = (e) => {
      const el = e.target.closest?.("[data-bio-sec]");
      if (el) trackBio(el.getAttribute("data-bio-sec"), el.getAttribute("data-bio-item"));
    };
    const onAux = (e) => e.button === 1 && onClick(e);
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onAux, true);
    const cleanup = () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onAux, true);
    };

    if (!from && !preview) return cleanup;
    document.querySelectorAll("a[data-mk-bio]").forEach((a) => {
      const url = new URL(a.getAttribute("href"), window.location.origin);
      if (from) url.searchParams.set("from", from);
      // Vista previa del admin: el click no se cuenta.
      if (preview) url.searchParams.set("preview", "1");
      a.setAttribute("href", url.pathname + url.search);
    });
    // Links directos al sitio (nota, recursos): la red va en utm_source.
    if (from) {
      document.querySelectorAll("a[data-mk-utm]").forEach((a) => {
        const url = new URL(a.getAttribute("href"), window.location.origin);
        url.searchParams.set("utm_source", from);
        a.setAttribute("href", url.pathname + url.search);
      });
    }
    return cleanup;
  }, []);
  return null;
}
