// Piezas de la bio (/links) que comparten la página pública, la API y el admin.

/** Secciones que se cuentan en la bio. El orden es el de la página. */
export const BIO_SECTIONS = [
  { id: "vista", label: "Visitas a la bio" },
  { id: "suscripcion", label: "Se suscribió" },
  { id: "sticky", label: "Botón fijo de suscripción" },
  { id: "paso-siguiente", label: "Descarga después de suscribirse" },
  { id: "boton", label: "Botones del admin" },
  { id: "nota", label: "Mi última nota" },
  { id: "mas-leido", label: "Lo más leído" },
  { id: "empezar", label: "¿Por dónde empiezo? (eligió opción)" },
  { id: "empezar-recurso", label: "¿Por dónde empiezo? (abrió recurso)" },
  { id: "recurso-gratis", label: "Recursos gratis" },
  { id: "guia-paga", label: "Guías completas" },
  { id: "youtube", label: "YouTube" },
  { id: "redes", label: "Redes" },
  { id: "sitio", label: "Ir al sitio" },
];
export const BIO_SECTION_IDS = BIO_SECTIONS.map((s) => s.id);

/**
 * "¿Por dónde empiezo?": cada opción lleva a los recursos que le sirven.
 * Los slugs que no existan (o los gratis sin archivo) se saltean solos.
 */
export const START_PATHS = [
  {
    id: "arrancar",
    label: "Quiero arrancar en data",
    hint: "Lo básico para dar tus primeros pasos, gratis.",
    slugs: ["sql-desde-cero", "primer-analisis", "diccionario-anti-jerga"],
  },
  {
    id: "trabajo",
    label: "Busco trabajo en data",
    hint: "El método que usé para conseguir mis primeros 3 trabajos.",
    slugs: ["metodo-iman"],
  },
  {
    id: "presentar",
    label: "Tengo que presentar resultados",
    hint: "Para que tu próximo readout se entienda a la primera.",
    slugs: ["presentar-a-stakeholders"],
  },
];
