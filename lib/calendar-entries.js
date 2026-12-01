// Cosas que Milo carga a mano en el calendario de envíos (eventos, publicaciones
// de otras redes, lanzamientos, colaboraciones, recordatorios). Cada categoría
// tiene sus propios campos; se guardan en calendar_entries.fields (jsonb).
// Lo usan el formulario (navegador) y la API (para validar lo que llega).

export const CATEGORIES = {
  evento: {
    label: "Evento",
    color: "#c2571a",
    tint: "#fdeee3",
    fields: [
      { key: "title", label: "Nombre del evento", type: "text", required: true, placeholder: "Ej: Charla en Data Week" },
      { key: "mode", label: "Modalidad", type: "select", options: ["Online", "Presencial", "Híbrido"] },
      { key: "end_time", label: "Termina a las", type: "time" },
      { key: "place", label: "Lugar o link para entrar", type: "text", placeholder: "Dirección, Zoom, Meet…" },
      { key: "organizer", label: "Organiza", type: "text", placeholder: "Quién lo organiza" },
      { key: "role", label: "Mi rol", type: "select", options: ["Doy la charla", "Organizo", "Panelista", "Asisto", "Otro"] },
      { key: "link", label: "Link de inscripción o info", type: "url" },
      { key: "notes", label: "Notas", type: "textarea" },
    ],
  },
  redes: {
    label: "Redes sociales",
    color: "#6d4bc4",
    tint: "#ece7f8",
    fields: [
      {
        key: "network", label: "Red", type: "select", required: true,
        options: ["Instagram", "LinkedIn", "TikTok", "YouTube", "Threads", "X (Twitter)", "Facebook", "Pinterest", "Substack", "Otra"],
      },
      {
        key: "format", label: "Formato", type: "select",
        options: ["Post", "Carrusel", "Reel / video corto", "Story", "Video largo", "En vivo", "Artículo", "Hilo", "Otro"],
      },
      { key: "title", label: "Tema o primera línea", type: "text", required: true, placeholder: "De qué trata la publicación" },
      { key: "status", label: "Estado", type: "select", options: ["Idea", "En preparación", "Programada", "Publicada"] },
      { key: "tool", label: "Dónde está programada", type: "text", placeholder: "Ej: Buffer, LinkedIn, Later…" },
      { key: "link", label: "Link", type: "url", placeholder: "Link a la publicación o al borrador" },
      { key: "notes", label: "Notas / copy", type: "textarea" },
    ],
  },
  lanzamiento: {
    label: "Lanzamiento o promo",
    color: "#b8860b",
    tint: "#fbf3d9",
    fields: [
      { key: "product", label: "Producto", type: "text", required: true, placeholder: "Ej: Ebook de SQL" },
      { key: "kind", label: "Tipo", type: "select", options: ["Lanzamiento", "Preventa", "Promo / descuento", "Cierre de carrito", "Relanzamiento"] },
      { key: "discount", label: "Descuento o cupón", type: "text", placeholder: "Ej: 30% con DATA30" },
      { key: "end_date", label: "Termina el", type: "date" },
      { key: "link", label: "Link de venta", type: "url" },
      { key: "notes", label: "Notas", type: "textarea" },
    ],
  },
  colaboracion: {
    label: "Colaboración / entrevista",
    color: "#0f8a7e",
    tint: "#e2f4f1",
    fields: [
      { key: "with", label: "Con quién", type: "text", required: true, placeholder: "Persona o marca" },
      { key: "kind", label: "Tipo", type: "select", options: ["Entrevista", "Podcast", "Live compartido", "Contenido patrocinado", "Colab en redes", "Otro"] },
      { key: "platform", label: "Dónde sale", type: "text", placeholder: "Ej: su canal de YouTube, Instagram…" },
      { key: "end_time", label: "Termina a las", type: "time" },
      { key: "link", label: "Link", type: "url" },
      { key: "contact", label: "Contacto", type: "text", placeholder: "Mail, usuario o teléfono" },
      { key: "notes", label: "Notas", type: "textarea" },
    ],
  },
  otro: {
    label: "Recordatorio / otro",
    color: "#5f6b7a",
    tint: "#eceff3",
    fields: [
      { key: "title", label: "Qué es", type: "text", required: true },
      { key: "link", label: "Link", type: "url" },
      { key: "notes", label: "Notas", type: "textarea" },
    ],
  },
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES);

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Título corto para mostrar en el calendario. */
export function entryTitle(entry) {
  const f = entry.fields || {};
  switch (entry.category) {
    case "redes": {
      const head = [f.network, f.format].filter(Boolean).join(" · ");
      return head ? `${head}: ${f.title || ""}`.trim() : f.title || "(sin tema)";
    }
    case "lanzamiento":
      return `${f.kind || "Lanzamiento"}: ${f.product || "(sin producto)"}`;
    case "colaboracion":
      return `${f.kind || "Colaboración"} con ${f.with || "(sin nombre)"}`;
    default:
      return f.title || "(sin título)";
  }
}

/**
 * Valida y limpia lo que llega del formulario. Devuelve { entry } o { error }.
 * Solo se guardan los campos que la categoría conoce.
 */
export function cleanEntry(input = {}) {
  const cat = CATEGORIES[input.category];
  if (!cat) return { error: "Elegí una categoría" };
  if (!DAY_RE.test(input.day || "")) return { error: "Falta el día" };
  const time = input.time ? String(input.time).slice(0, 5) : null;
  if (time && !TIME_RE.test(time)) return { error: "La hora no es válida" };

  const raw = input.fields && typeof input.fields === "object" ? input.fields : {};
  const fields = {};
  for (const def of cat.fields) {
    let v = raw[def.key];
    if (v == null) continue;
    v = String(v).trim().slice(0, def.type === "textarea" ? 5000 : 500);
    if (!v) continue;
    if (def.type === "select" && def.options && !def.options.includes(v)) continue;
    if (def.type === "time" && !TIME_RE.test(v)) return { error: `“${def.label}” no es una hora válida` };
    if (def.type === "date" && !DAY_RE.test(v)) return { error: `“${def.label}” no es una fecha válida` };
    if (def.type === "url" && !/^https?:\/\//i.test(v)) v = `https://${v}`;
    fields[def.key] = v;
  }
  const missing = cat.fields.find((d) => d.required && !fields[d.key]);
  if (missing) return { error: `Completá “${missing.label}”` };

  return { entry: { category: input.category, day: input.day, time, fields } };
}
