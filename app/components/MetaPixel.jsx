"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { META_PIXEL_ID, fbqTrack } from "../../lib/meta-pixel";

// Páginas de venta: al entrar se manda ViewContent con el nombre del ebook.
const PRODUCTS = {
  "/recursos/metodo-iman": "Método Imán",
  "/recursos/presentar-a-stakeholders": "La Presentación que Funciona",
};

const isAdmin = (p) => p?.startsWith("/administracion-general");

export default function MetaPixel() {
  const pathname = usePathname();
  const lastPath = useRef(null);

  // PageView en cada cambio de página (la navegación interna de Next no recarga,
  // así que el PageView automático del snippet solo cubriría la primera).
  useEffect(() => {
    if (!META_PIXEL_ID || isAdmin(pathname) || lastPath.current === pathname) return;
    const first = lastPath.current === null;
    lastPath.current = pathname;
    if (!first) fbqTrack("PageView");
    const product = PRODUCTS[pathname];
    if (product) fbqTrack("ViewContent", { content_name: product, content_type: "product" });
  }, [pathname]);

  // InitiateCheckout cuando alguien hace clic en cualquier botón que lleva al pago de Hotmart.
  useEffect(() => {
    if (!META_PIXEL_ID) return;
    const onClick = (e) => {
      const a = e.target.closest?.("a[href]");
      if (!a) return;
      let host = "";
      try { host = new URL(a.href).hostname; } catch { return; }
      if (!/(^|\.)hotmart\.com$/.test(host) && host !== "hotm.art") return;
      fbqTrack("InitiateCheckout", {
        content_name: PRODUCTS[window.location.pathname] || undefined,
      });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  if (!META_PIXEL_ID || isAdmin(pathname)) return null;

  // Sin el <noscript><img> del snippet oficial: React precarga esa imagen aunque
  // haya JS y Meta contaba cada visita dos veces.
  return (
    <Script id="meta-pixel" strategy="afterInteractive">
      {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META_PIXEL_ID}');fbq('track','PageView');`}
    </Script>
  );
}
