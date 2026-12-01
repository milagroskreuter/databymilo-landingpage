// Datos y helpers del calendario general del hub: de dónde sale cada cosa,
// sus colores y cómo se normaliza todo a un mismo formato de "ítem".
import { arDateKey, arTime, arToISO, arDayStartISO, addDaysKey, weekdayOfKey } from "@/lib/marketing/content/dates";
import { CATEGORIES, entryTitle } from "@/lib/calendar-entries";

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

/**
 * Cómo se ve cada cosa. Los mails propios van en tonos vino; las publicaciones,
 * con el color de su app; lo demás que se carga a mano, con el de su categoría.
 * bg = fondo del chip (puede ser un degradé) · color = color sólido para puntos
 * y bordes · badge = sigla chiquita que va adentro del chip.
 */
export const LOOKS = {
  carta: { label: "Carta", long: "La carta del domingo", color: "#7a1640", badge: "✉" },
  corpo: { label: "Corpo", long: "Edición Corpo", color: "#c0457a", badge: "✦" },
  instagram: {
    label: "Instagram", long: "Instagram", color: "#d62976", badge: "IG",
    bg: "linear-gradient(45deg,#f5a623 0%,#e4405f 45%,#c13584 75%,#833ab4 100%)",
  },
  facebook: { label: "Facebook", long: "Facebook (Meta)", color: "#1877f2", badge: "f" },
  linkedin: { label: "LinkedIn", long: "LinkedIn", color: "#0a66c2", badge: "in" },
  tiktok: { label: "TikTok", long: "TikTok", color: "#111111", badge: "TT", ring: "#25f4ee" },
  youtube: { label: "YouTube", long: "YouTube", color: "#e00000", badge: "▶" },
  threads: { label: "Threads", long: "Threads", color: "#333333", badge: "@" },
  x: { label: "X", long: "X (Twitter)", color: "#000000", badge: "X" },
  pinterest: { label: "Pinterest", long: "Pinterest", color: "#e60023", badge: "P" },
  substack: { label: "Substack", long: "Substack", color: "#ff6719", badge: "S" },
  "otra-red": { label: "Otra red", long: "Otra red", color: "#6b7280", badge: "•" },
  evento: { label: "Eventos", long: "Evento", color: CATEGORIES.evento.color, badge: "★" },
  lanzamiento: { label: "Lanzamientos", long: "Lanzamiento o promo", color: CATEGORIES.lanzamiento.color, badge: "$" },
  colaboracion: { label: "Colaboraciones", long: "Colaboración / entrevista", color: CATEGORIES.colaboracion.color, badge: "⇄" },
  otro: { label: "Otros", long: "Recordatorio / otro", color: CATEGORIES.otro.color, badge: "•" },
};
export const LOOK_KEYS = Object.keys(LOOKS);

// Nombre de la red (como se elige en el formulario) → app
const NETWORK_LOOK = {
  Instagram: "instagram", LinkedIn: "linkedin", TikTok: "tiktok", YouTube: "youtube", Threads: "threads",
  "X (Twitter)": "x", Facebook: "facebook", Pinterest: "pinterest", Substack: "substack", Otra: "otra-red",
};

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
 * { id, src, look, kind: scheduled | sent | planned, when, day, allDay, subject, href, ... }
 * - src: de dónde viene (carta, corpo, meta o la categoría de lo cargado a mano)
 * - look: cómo se pinta y cómo se filtra (ver LOOKS)
 * - kind: scheduled = sale solo · sent = ya salió · planned = cargado a mano
 */
export function buildItems({ broadcasts = [], corpo = [], socialPosts = [], entries = [] }) {
  const out = [];
  const add = (it) => {
    const day = it.day || (it.when && arDateKey(it.when));
    if (day) out.push({ ...it, day });
  };

  for (const b of broadcasts) {
    add({
      id: `carta-${b.id}`, src: "carta", look: "carta", when: broadcastWhen(b), subject: b.subject || "(sin asunto)",
      kind: b.status === "scheduled" ? "scheduled" : "sent", recipients: b.recipients,
    });
  }
  for (const c of corpo) {
    add({
      id: c.id, src: "corpo", look: "corpo", when: c.when, subject: c.subject || "(sin título)", publish_at: c.publish_at,
      kind: c.status === "scheduled" ? "scheduled" : "sent", recipients: c.recipients,
    });
  }
  // Lo programado en la página de Facebook (Meta Business Suite)
  for (const p of socialPosts) {
    add({ id: `fb-${p.id}`, src: "meta", look: "facebook", when: p.when, subject: postTitle(p), kind: "scheduled", href: p.permalink });
  }
  for (const en of entries) {
    const isRed = en.category === "redes";
    const look = isRed ? NETWORK_LOOK[en.fields?.network] || "otra-red" : en.category;
    add({
      id: en.id, src: en.category, look, kind: "planned", entry: en, fields: en.fields || {}, day: en.day,
      // En las publicaciones la app ya se ve por el color y la sigla: alcanza con el tema
      subject: isRed ? en.fields?.title || "(sin tema)" : entryTitle(en),
      format: isRed ? en.fields?.format || null : null,
      allDay: !en.time, href: en.fields?.link || null,
      when: en.time ? arToISO(en.day, en.time) : arDayStartISO(en.day),
    });
  }
  out.sort((a, b) => (a.when || "").localeCompare(b.when || ""));
  return out;
}
