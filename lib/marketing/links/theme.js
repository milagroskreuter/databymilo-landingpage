// Diseño de la página /links: modelo del tema, temas listos y cómo se traduce a CSS.
// Sin dependencias de servidor: lo usan la página pública, la API y el editor del admin.

export const HEX_RE = /^#[0-9a-f]{6}$/i;

// Fuentes disponibles. Las tres primeras ya las carga el sitio; el resto vive en
// fonts.js (con preload apagado: el navegador solo baja la que se usa).
export const FONTS = [
  { id: "playfair", label: "Playfair", kind: "Serif elegante", stack: "var(--font-playfair), Georgia, serif" },
  { id: "fraunces", label: "Fraunces", kind: "Serif suave", stack: "var(--lk-f-fraunces), Georgia, serif" },
  { id: "dmserif", weight: 400, label: "DM Serif", kind: "Serif de revista", stack: "var(--lk-f-dmserif), Georgia, serif" },
  { id: "instrument", weight: 400, label: "Instrument", kind: "Serif fina", stack: "var(--lk-f-instrument), Georgia, serif" },
  { id: "montserrat", label: "Montserrat", kind: "Sans clásica", stack: "var(--font-montserrat), system-ui, sans-serif" },
  { id: "dmsans", label: "DM Sans", kind: "Sans limpia", stack: "var(--lk-f-dmsans), system-ui, sans-serif" },
  { id: "poppins", label: "Poppins", kind: "Sans redonda", stack: "var(--lk-f-poppins), system-ui, sans-serif" },
  { id: "grotesk", label: "Space Grotesk", kind: "Sans tech", stack: "var(--lk-f-grotesk), system-ui, sans-serif" },
  { id: "syne", label: "Syne", kind: "Display moderna", stack: "var(--lk-f-syne), system-ui, sans-serif" },
  { id: "mono", label: "Space Mono", kind: "Monoespaciada", stack: "var(--lk-f-mono), ui-monospace, monospace" },
  { id: "caveat", label: "Caveat", kind: "Manuscrita", stack: "var(--font-caveat), cursive" },
  { id: "pacifico", weight: 400, label: "Pacifico", kind: "Script retro", stack: "var(--lk-f-pacifico), cursive" },
];
const FONT_BY_ID = Object.fromEntries(FONTS.map((f) => [f.id, f]));
export const fontStack = (id) => (FONT_BY_ID[id] || FONT_BY_ID.montserrat).stack;
const titleWeight = (id) => (FONT_BY_ID[id] || {}).weight || 700;

// Paleta de la marca para elegir rápido en los selectores de color.
export const BRAND_SWATCHES = [
  { hex: "#fdf5ec", label: "Crema" },
  { hex: "#f7ead9", label: "Crema 200" },
  { hex: "#ffffff", label: "Blanco" },
  { hex: "#fadbe8", label: "Rosa claro" },
  { hex: "#f2b7d1", label: "Rosa 200" },
  { hex: "#d4447a", label: "Rosa" },
  { hex: "#8b1a4a", label: "Vino" },
  { hex: "#2a1520", label: "Noche" },
  { hex: "#1a1a1a", label: "Tinta" },
  { hex: "#e8d9f0", label: "Lavanda" },
  { hex: "#b797cf", label: "Lavanda fuerte" },
  { hex: "#f58a7a", label: "Coral" },
  { hex: "#fbe7a8", label: "Manteca" },
];

// Opciones de cada campo (el primer valor es el de por defecto si llega algo raro).
export const OPTIONS = {
  bgType: ["solid", "gradient", "image"],
  pattern: ["none", "dots", "grid", "lines", "noise"],
  photoShape: ["circle", "rounded", "square", "hidden"],
  photoSize: ["m", "s", "l"],
  align: ["center", "left"],
  titleSize: ["m", "s", "l"],
  btnStyle: ["solid", "outline", "soft", "shadow", "glass"],
  btnShape: ["rounded", "square", "pill"],
  btnAlign: ["left", "center"],
  btnSize: ["m", "s", "l"],
  hover: ["lift", "grow", "glow", "none"],
  featEffect: ["none", "shine", "pulse", "wiggle"],
  socialPos: ["bottom", "top"],
  socialStyle: ["outline", "filled", "plain"],
  spacing: ["m", "s", "l"],
};

export const DEFAULT_THEME = {
  preset: "milo",
  bg: { type: "solid", color: "#fdf5ec", color2: "#fadbe8", angle: 160, image: "", overlay: 30, pattern: "none" },
  colors: { title: "#8b1a4a", text: "#4a3640", accent: "#d4447a" },
  font: { title: "playfair", body: "montserrat", titleItalic: true, titleSize: "m" },
  profile: { photoShape: "circle", photoSize: "m", photoRing: true, align: "center" },
  button: {
    style: "solid",
    shape: "rounded",
    bg: "#ffffff",
    fg: "#1a1a1a",
    align: "left",
    size: "m",
    arrow: true,
    iconBubble: true,
    hover: "lift",
    shadow: true,
  },
  featured: { bg: "#8b1a4a", fg: "#fdf5ec", effect: "none" },
  socials: { position: "bottom", style: "outline" },
  extras: { animateIn: true, showSiteLink: true, spacing: "m" },
};

// Mezcla parcial sobre el tema por defecto (para armar los temas listos).
function t(patch) {
  const out = structuredCloneSafe(DEFAULT_THEME);
  for (const [k, v] of Object.entries(patch)) {
    out[k] = typeof v === "object" && !Array.isArray(v) && v !== null ? { ...out[k], ...v } : v;
  }
  return out;
}

function structuredCloneSafe(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export const PRESETS = [
  { id: "milo", label: "Data by Milo", theme: t({ preset: "milo" }) },
  {
    id: "vino-noche",
    label: "Vino de noche",
    theme: t({
      preset: "vino-noche",
      bg: { type: "gradient", color: "#2a1520", color2: "#6a103a", angle: 160, pattern: "dots" },
      colors: { title: "#fdf5ec", text: "#f2b7d1", accent: "#f2b7d1" },
      button: { style: "glass", shape: "pill", bg: "#ffffff", fg: "#fdf5ec", shadow: false, hover: "glow" },
      featured: { bg: "#d4447a", fg: "#ffffff", effect: "shine" },
      socials: { position: "bottom", style: "plain" },
    }),
  },
  {
    id: "crema-minimal",
    label: "Crema minimal",
    theme: t({
      preset: "crema-minimal",
      bg: { type: "solid", color: "#fffaf4" },
      colors: { title: "#1a1a1a", text: "#4a3640", accent: "#1a1a1a" },
      font: { title: "instrument", body: "dmsans", titleItalic: true, titleSize: "l" },
      profile: { photoShape: "rounded", photoRing: false },
      button: { style: "outline", shape: "square", bg: "#1a1a1a", fg: "#1a1a1a", shadow: false, iconBubble: false, align: "center", arrow: false },
      featured: { bg: "#1a1a1a", fg: "#fffaf4", effect: "none" },
      socials: { style: "plain" },
    }),
  },
  {
    id: "lavanda",
    label: "Lavanda soñada",
    theme: t({
      preset: "lavanda",
      bg: { type: "gradient", color: "#e8d9f0", color2: "#fadbe8", angle: 180, pattern: "none" },
      colors: { title: "#6a103a", text: "#4a3640", accent: "#b797cf" },
      font: { title: "fraunces", body: "poppins", titleItalic: true, titleSize: "m" },
      button: { style: "solid", shape: "pill", bg: "#ffffff", fg: "#4a3640", align: "center", arrow: false, hover: "grow" },
      featured: { bg: "#b797cf", fg: "#ffffff", effect: "pulse" },
      socials: { style: "filled" },
    }),
  },
  {
    id: "terminal",
    label: "Data terminal",
    theme: t({
      preset: "terminal",
      bg: { type: "solid", color: "#121016", pattern: "grid" },
      colors: { title: "#fdf5ec", text: "#cbbcc2", accent: "#ff6fa5" },
      font: { title: "mono", body: "mono", titleItalic: false, titleSize: "s" },
      profile: { photoShape: "square", photoRing: true, align: "left" },
      button: { style: "outline", shape: "square", bg: "#ff6fa5", fg: "#fdf5ec", shadow: false, iconBubble: false, hover: "glow" },
      featured: { bg: "#ff6fa5", fg: "#121016", effect: "none" },
      socials: { style: "outline", position: "top" },
    }),
  },
  {
    id: "brutal",
    label: "Brutal manteca",
    theme: t({
      preset: "brutal",
      bg: { type: "solid", color: "#fbe7a8", pattern: "dots" },
      colors: { title: "#1a1a1a", text: "#1a1a1a", accent: "#d4447a" },
      font: { title: "syne", body: "grotesk", titleItalic: false, titleSize: "l" },
      profile: { photoShape: "rounded", photoRing: false },
      button: { style: "shadow", shape: "rounded", bg: "#ffffff", fg: "#1a1a1a", hover: "lift" },
      featured: { bg: "#f58a7a", fg: "#1a1a1a", effect: "wiggle" },
      socials: { style: "filled" },
    }),
  },
  {
    id: "atardecer",
    label: "Atardecer",
    theme: t({
      preset: "atardecer",
      bg: { type: "gradient", color: "#f58a7a", color2: "#8b1a4a", angle: 200, pattern: "noise" },
      colors: { title: "#ffffff", text: "#fdf5ec", accent: "#fbe7a8" },
      font: { title: "dmserif", body: "dmsans", titleItalic: true, titleSize: "l" },
      button: { style: "glass", shape: "rounded", bg: "#ffffff", fg: "#ffffff", shadow: false, align: "center", hover: "grow" },
      featured: { bg: "#fbe7a8", fg: "#6a103a", effect: "shine" },
      socials: { style: "plain" },
    }),
  },
  {
    id: "rosa-pop",
    label: "Rosa pop",
    theme: t({
      preset: "rosa-pop",
      bg: { type: "solid", color: "#d4447a", pattern: "lines" },
      colors: { title: "#ffffff", text: "#fdf0f6", accent: "#fbe7a8" },
      font: { title: "pacifico", body: "poppins", titleItalic: false, titleSize: "m" },
      profile: { photoRing: true },
      button: { style: "solid", shape: "pill", bg: "#ffffff", fg: "#8b1a4a", align: "center", arrow: false, hover: "grow" },
      featured: { bg: "#fbe7a8", fg: "#6a103a", effect: "pulse" },
      socials: { style: "filled" },
    }),
  },
];

/* ---------------------------------------------------------------- validación */

const pick = (v, allowed) => (allowed.includes(v) ? v : allowed[0]);
const color = (v, def) => (typeof v === "string" && HEX_RE.test(v.trim()) ? v.trim().toLowerCase() : def);
const bool = (v, def) => (typeof v === "boolean" ? v : def);
const num = (v, min, max, def) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def;
};

/** Imagen de fondo: ruta del sitio o URL https, sin caracteres que rompan el CSS. */
export function safeImageUrl(v) {
  const s = typeof v === "string" ? v.trim().slice(0, 500) : "";
  if (!s || /["'()\\\s<>]/.test(s)) return "";
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  try {
    const u = new URL(s);
    return u.protocol === "https:" ? u.toString() : "";
  } catch {
    return "";
  }
}

/** Deja un tema siempre completo y válido (lo que llegue de la base o del admin). */
export function normalizeTheme(input) {
  const d = DEFAULT_THEME;
  const i = input && typeof input === "object" ? input : {};
  const g = (k) => (i[k] && typeof i[k] === "object" ? i[k] : {});
  const bg = g("bg");
  const colors = g("colors");
  const font = g("font");
  const profile = g("profile");
  const button = g("button");
  const featured = g("featured");
  const socials = g("socials");
  const extras = g("extras");
  return {
    // Sin tema guardado todavía = el de la marca.
    preset: typeof i.preset === "string" ? i.preset.slice(0, 40) : input ? "" : d.preset,
    bg: {
      type: pick(bg.type, OPTIONS.bgType),
      color: color(bg.color, d.bg.color),
      color2: color(bg.color2, d.bg.color2),
      angle: num(bg.angle, 0, 360, d.bg.angle),
      image: safeImageUrl(bg.image),
      overlay: num(bg.overlay, 0, 85, d.bg.overlay),
      pattern: pick(bg.pattern, OPTIONS.pattern),
    },
    colors: {
      title: color(colors.title, d.colors.title),
      text: color(colors.text, d.colors.text),
      accent: color(colors.accent, d.colors.accent),
    },
    font: {
      title: FONT_BY_ID[font.title] ? font.title : d.font.title,
      body: FONT_BY_ID[font.body] ? font.body : d.font.body,
      titleItalic: bool(font.titleItalic, d.font.titleItalic),
      titleSize: pick(font.titleSize, OPTIONS.titleSize),
    },
    profile: {
      photoShape: pick(profile.photoShape, OPTIONS.photoShape),
      photoSize: pick(profile.photoSize, OPTIONS.photoSize),
      photoRing: bool(profile.photoRing, d.profile.photoRing),
      align: pick(profile.align, OPTIONS.align),
    },
    button: {
      style: pick(button.style, OPTIONS.btnStyle),
      shape: pick(button.shape, OPTIONS.btnShape),
      bg: color(button.bg, d.button.bg),
      fg: color(button.fg, d.button.fg),
      align: pick(button.align, OPTIONS.btnAlign),
      size: pick(button.size, OPTIONS.btnSize),
      arrow: bool(button.arrow, d.button.arrow),
      iconBubble: bool(button.iconBubble, d.button.iconBubble),
      hover: pick(button.hover, OPTIONS.hover),
      shadow: bool(button.shadow, d.button.shadow),
    },
    featured: {
      bg: color(featured.bg, d.featured.bg),
      fg: color(featured.fg, d.featured.fg),
      effect: pick(featured.effect, OPTIONS.featEffect),
    },
    socials: {
      position: pick(socials.position, OPTIONS.socialPos),
      style: pick(socials.style, OPTIONS.socialStyle),
    },
    extras: {
      animateIn: bool(extras.animateIn, d.extras.animateIn),
      showSiteLink: bool(extras.showSiteLink, d.extras.showSiteLink),
      spacing: pick(extras.spacing, OPTIONS.spacing),
    },
  };
}

/* ---------------------------------------------------------------- a CSS */

const PHOTO_PX = { s: 84, m: 112, l: 148 };
const TITLE_PX = { s: 28, m: 38, l: 50 };
const RADIUS = { square: "6px", rounded: "16px", pill: "999px" };
const BTN_H = { s: "50px", m: "58px", l: "68px" };
const BTN_FS = { s: "14px", m: "15px", l: "17px" };
const GAP = { s: "8px", m: "12px", l: "18px" };

export function backgroundCss(bg) {
  if (bg.type === "gradient") return `linear-gradient(${bg.angle}deg, ${bg.color}, ${bg.color2})`;
  if (bg.type === "image" && bg.image) {
    const o = (bg.overlay / 100).toFixed(2);
    return `linear-gradient(rgba(0,0,0,${o}), rgba(0,0,0,${o})), url("${bg.image}") center / cover no-repeat, ${bg.color}`;
  }
  return bg.color;
}

/** Variables CSS que usa links.css. */
export function themeVars(theme) {
  const th = normalizeTheme(theme);
  return {
    "--lk-bg": backgroundCss(th.bg),
    "--lk-bg-color": th.bg.color,
    "--lk-title": th.colors.title,
    "--lk-text": th.colors.text,
    "--lk-accent": th.colors.accent,
    "--lk-font-title": fontStack(th.font.title),
    "--lk-font-body": fontStack(th.font.body),
    "--lk-title-weight": titleWeight(th.font.title),
    "--lk-title-size": `${TITLE_PX[th.font.titleSize]}px`,
    "--lk-photo": `${PHOTO_PX[th.profile.photoSize]}px`,
    "--lk-btn-bg": th.button.bg,
    "--lk-btn-fg": th.button.fg,
    "--lk-btn-radius": RADIUS[th.button.shape],
    "--lk-btn-h": BTN_H[th.button.size],
    "--lk-btn-fs": BTN_FS[th.button.size],
    "--lk-feat-bg": th.featured.bg,
    "--lk-feat-fg": th.featured.fg,
    "--lk-gap": GAP[th.extras.spacing],
  };
}

/** Clases modificadoras del contenedor de la página. */
export function themeClasses(theme) {
  const th = normalizeTheme(theme);
  return [
    `lk-btn--${th.button.style}`,
    `lk-hover--${th.button.hover}`,
    `lk-btnalign--${th.button.align}`,
    th.button.shadow ? "lk-btn-shadow" : "",
    th.button.iconBubble ? "lk-icon-bubble" : "",
    `lk-feat--${th.featured.effect}`,
    `lk-photo--${th.profile.photoShape}`,
    th.profile.photoRing ? "lk-photo-ring" : "",
    `lk-align--${th.profile.align}`,
    `lk-soc--${th.socials.style}`,
    `lk-pattern--${th.bg.pattern}`,
    th.font.titleItalic ? "lk-title-italic" : "",
    th.extras.animateIn ? "lk-anim" : "",
  ]
    .filter(Boolean)
    .join(" ");
}
