// Portadas de las guías pagas. Las usan la biblioteca (/recursos) y la bio (/links).
export const PAID_COVERS = {
  "presentar-a-stakeholders": { src: "/portada-presentacion.svg", alt: "Portada de La Presentación que Funciona" },
  "metodo-iman": { src: "/metodo-iman/portada.webp", alt: "Portada del ebook Método Imán" },
};

export function getPaidCover(slug) {
  return PAID_COVERS[slug] || null;
}
