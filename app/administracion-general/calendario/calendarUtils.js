// Datos y helpers del calendario general del hub: de dónde sale cada cosa,
// sus colores y cómo se normaliza todo a un mismo formato de "ítem".
import { arDateKey, arTime, arToISO, arDayStartISO, addDaysKey, weekdayOfKey } from "@/lib/marketing/content/dates";
import { CATEGORIES, CATEGORY_KEYS, entryTitle } from "@/lib/calendar-entries";
import { NETWORK_BY_ID, STATUS_BY_ID, FORMAT_BY_ID } from "@/lib/marketing/constants";

export const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const WEEKDAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

// Los dos envíos fijos y el día de la semana en que salen (0 = domingo)
export const FIXED = {
  carta: { label: "La carta del domingo", short: "carta", weekday: 0, dayName: "domingo", dayPlural: "domingos" },
  corpo: { label: "Edición Corpo", short: "corpo", weekday: 2, dayName: "martes", dayPlural: "martes" },
};

const SHORT_CAT = {
  evento: "Eventos", redes: "Redes (a mano)", lanzamiento: "Lanzamientos", colaboracion: "Colaboraciones", otro: "Otros",
};

// Todas las fuentes, en el orden de los filtros. color = fuerte, tint = fondo suave.
export const SOURCES = {
  carta: { label: "Carta", long: "La carta del domingo", color: "#8b1a4a", tint: "#f6e3ec" },
  corpo: { label: "Corpo", long: "Edición Corpo", color: "#4f3d8f", tint: "#e9e5f5" },
  contenido: { label: "Contenido", long: "Calendario de contenido", color: "#4a7c2a", tint: "#e8f1e1" },
  meta: { label: "Meta", long: "Programado en Meta", color: "#3b6fd8", tint: "#e6eefc" },
  ...Object.fromEntries(CATEGORY_KEYS.map((k) => [
    k, { label: SHORT_CAT[k] || CATEGORIES[k].label, long: CATEGORIES[k].label, color: CATEGORIES[k].color, tint: CATEGORIES[k].tint, manual: true },
  ])),
};
export const SOURCE_KEYS = Object.keys(SOURCES);

export function longDay(key) {
  const [, m, d] = key.split("-").map(Number);
  return `${WEEKDAY_NAMES[weekdayOfKey(key)]} ${d} de ${MONTHS[m - 1]}`;
}

export function shortDay(key) {
  return `${Number(key.slice(8))} ${MONTHS[Number(key.slice(5, 7)) - 1].slice(0, 3)}`;
}

export function relDays(n) {
  if (n === 0) return "hoy";
  if (n === 1) return "mañana";
  if (n === -1) return "ayer";
  return n > 0 ? `en ${n} días` : `hace ${-n} días`;
}

/** Próximas fechas (desde hoy) que caen en ese día de la semana. */
export function nextWeekdays(today, weekday, count) {
  let k = addDaysKey(today, (weekday - weekdayOfKey(today) + 7) % 7);
  const out = [];
  for (let i = 0; i < count; i++, k = addDaysKey(k, 7)) out.push(k);
  return out;
}

export const timeText = (it) => (it.allDay ? "todo el día" : `${arTime(it.when)} h`);
export const chipTime = (it) => (it.allDay ? "" : arTime(it.when));

/** Fecha que importa de cada broadcast: cuándo sale o cuándo salió. */
function broadcastWhen(b) {
  if (b.status === "scheduled") return b.scheduled_at;
  if (b.status === "sent") return b.sent_at || b.scheduled_at || b.created_at;
  if (b.status === "queued" || b.status === "sending") return b.scheduled_at || b.created_at;
  return null; // borradores: no tienen día
}

function postTitle(p) {
  const line = (p.message || "").split("\n").map((l) => l.trim()).find(Boolean);
  return line || "(publicación sin texto)";
}

/**
 * Todo lo que va al calendario, con un mismo formato:
 * { id, src, kind: scheduled | sent | planned, when, day, allDay, subject, href, detail, ... }
 * - scheduled: va a salir solo (carta, corpo, Meta)
 * - sent: ya salió / se publicó
 * - planned: está en el plan (contenido de Marketing, lo cargado a mano)
 */
export function buildItems({ broadcasts = [], corpo = [], socialPosts = [], content = [], entries = [] }) {
  const out = [];
  const add = (it) => {
    const day = it.day || (it.when && arDateKey(it.when));
    if (day) out.push({ ...it, day });
  };

  for (const b of broadcasts) {
    add({
      id: `carta-${b.id}`, src: "carta", when: broadcastWhen(b), subject: b.subject || "(sin asunto)",
      kind: b.status === "scheduled" ? "scheduled" : "sent", recipients: b.recipients,
    });
  }
  for (const c of corpo) {
    add({
      id: c.id, src: "corpo", when: c.when, subject: c.subject || "(sin título)", publish_at: c.publish_at,
      kind: c.status === "scheduled" ? "scheduled" : "sent", recipients: c.recipients,
    });
  }
  for (const p of socialPosts) {
    add({ id: `fb-${p.id}`, src: "meta", when: p.when, subject: postTitle(p), kind: "scheduled", href: p.permalink });
  }
  for (const c of content) {
    const net = NETWORK_BY_ID[c.network]?.label || c.network || "";
    const published = c.status === "publicado";
    add({
      id: `mk-${c.id}`, src: "contenido", when: published && c.published_at ? c.published_at : c.scheduled_at,
      subject: `${net ? `${net}: ` : ""}${c.title || "(sin título)"}`,
      kind: published ? "sent" : "planned",
      status: STATUS_BY_ID[c.status]?.label || c.status,
      format: FORMAT_BY_ID[c.format]?.label || c.format,
      href: published && c.permalink ? c.permalink : null,
      internal: "/administracion-general/marketing/calendario",
    });
  }
  for (const en of entries) {
    add({
      id: en.id, src: en.category, kind: "planned", entry: en, fields: en.fields || {}, day: en.day,
      subject: entryTitle(en), allDay: !en.time, href: en.fields?.link || null,
      when: en.time ? arToISO(en.day, en.time) : arDayStartISO(en.day),
    });
  }
  out.sort((a, b) => (a.when || "").localeCompare(b.when || ""));
  return out;
}
