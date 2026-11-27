"use client";
import BioView from "@/app/links/BioView";
import { FONTS, PRESETS, backgroundCss } from "@/lib/marketing/links/theme";
import { ColorField, ContrastWarn, contrast, Field, ImageField, Range, Section, Segmented, Tiles, Toggle } from "./controls";

const SIZES = [
  { id: "s", label: "Chico" },
  { id: "m", label: "Mediano" },
  { id: "l", label: "Grande" },
];

const SAMPLE_LINKS = [
  { id: "a", title: "Mi guía nueva", featured: true, icon: "book" },
  { id: "b", title: "La carta del domingo", icon: "mail" },
  { id: "c", title: "Recursos gratis", icon: "gift" },
];

/** Miniatura real de la página con un tema (la misma vista que /links, achicada). */
function PresetThumb({ page, links, theme }) {
  return (
    <span className="mk-bio-thumb" aria-hidden="true">
      <span className="mk-bio-thumb-inner">
        <BioView as="div" preview page={{ ...page, theme: { ...theme, extras: { ...theme.extras, animateIn: false } } }} links={links} />
      </span>
    </span>
  );
}

export default function DesignPanel({ page, links, theme, setT, applyPreset, onError }) {
  const thumbLinks = (links.length ? links.slice(0, 3) : SAMPLE_LINKS).map((l, i) => ({ ...l, featured: links.length ? l.featured : i === 0 }));
  const bgSolid = theme.bg.type === "image" ? "#777777" : theme.bg.color;
  const b = theme.button;

  // Dibujito de un botón con el estilo elegido, sobre el fondo actual.
  // Si el color del botón casi no se distingue del fondo, el dibujito usa el del texto.
  const ink = contrast(b.bg, bgSolid) < 1.6 ? b.fg : b.bg;
  const btnPv = (style) => {
    const base = { borderRadius: b.shape === "pill" ? 999 : b.shape === "square" ? 3 : 7, color: b.fg };
    const map = {
      solid: { background: b.bg, border: `1px solid ${b.fg}33` },
      outline: { background: "transparent", border: `2px solid ${ink}` },
      soft: { background: `${ink}2e`, border: "1px solid transparent" },
      shadow: { background: b.bg, border: `1.5px solid ${b.fg}`, boxShadow: `3px 3px 0 ${b.fg}` },
      glass: { background: "rgba(255,255,255,.22)", border: "1px solid rgba(255,255,255,.5)", backdropFilter: "blur(6px)" },
    };
    return (
      // El vidrio solo se luce sobre algo con color: si el fondo es claro, lo mostramos sobre un degradado.
      <span
        className="mk-bio-pv-stage"
        style={{
          background:
            style === "glass" && contrast(bgSolid, "#ffffff") < 2 ? "linear-gradient(135deg, #f58a7a, #8b1a4a)" : backgroundCss(theme.bg),
        }}
      >
        <span className="mk-bio-pv-btn" style={{ ...base, ...map[style] }} />
      </span>
    );
  };

  const shapePv = (r) => (
    <span className="mk-bio-pv-stage is-light">
      <span className="mk-bio-pv-btn" style={{ borderRadius: r, background: "#fff", border: "1.5px solid #8b1a4a55" }} />
    </span>
  );

  const pattern = {
    none: {},
    dots: { backgroundImage: "radial-gradient(#8b1a4a44 1.2px, transparent 1.5px)", backgroundSize: "9px 9px" },
    grid: {
      backgroundImage: "linear-gradient(#8b1a4a2e 1px, transparent 1px), linear-gradient(90deg, #8b1a4a2e 1px, transparent 1px)",
      backgroundSize: "12px 12px",
    },
    lines: { backgroundImage: "repeating-linear-gradient(135deg, #8b1a4a33 0 1px, transparent 1px 7px)" },
    noise: {
      backgroundImage:
        "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.45'/%3E%3C/svg%3E\")",
    },
  };

  const fontTiles = (which) =>
    FONTS.map((f) => ({
      id: f.id,
      label: f.label,
      hint: f.kind,
      preview: (
        <span className="mk-bio-pv-font" style={{ fontFamily: f.stack, fontWeight: f.weight || (which === "title" ? 700 : 500) }}>
          Aa
        </span>
      ),
    }));

  return (
    <div className="mk-bio-panel">
      <Section icon="✦" title="Temas listos" hint="Un clic y cambia todo. Después ajustás lo que quieras." defaultOpen>
        <div className="mk-bio-presets">
          {PRESETS.map((p) => {
            const on = theme.preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                className={`mk-bio-preset${on ? " is-on" : ""}`}
                onClick={() => applyPreset(p)}
                aria-pressed={on}
              >
                <PresetThumb page={page} links={thumbLinks} theme={p.theme} />
                <span className="mk-bio-preset-label">
                  {on ? "✓ " : ""}
                  {p.label}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mk-bio-hint">
          {theme.preset ? "Estás usando un tema listo." : "Tema personalizado: lo armaste vos a partir de un tema."} Si no te gusta cómo quedó,
          “Descartar” vuelve a lo último guardado.
        </p>
      </Section>

      <Section icon="◐" title="Fondo" hint="Color liso, degradado o una foto, con textura opcional.">
        <Field label="Tipo de fondo">
          <Tiles
            cols={3}
            label="Tipo de fondo"
            value={theme.bg.type}
            onChange={(v) => setT("bg", { type: v })}
            options={[
              { id: "solid", label: "Color", preview: <span className="mk-bio-pv-fill" style={{ background: theme.bg.color }} /> },
              {
                id: "gradient",
                label: "Degradado",
                preview: <span className="mk-bio-pv-fill" style={{ background: `linear-gradient(${theme.bg.angle}deg, ${theme.bg.color}, ${theme.bg.color2})` }} />,
              },
              {
                id: "image",
                label: "Imagen",
                preview: theme.bg.image ? (
                  <span className="mk-bio-pv-fill" style={{ background: `url("${theme.bg.image}") center/cover` }} />
                ) : (
                  <span className="mk-bio-pv-fill is-icon">🖼</span>
                ),
              },
            ]}
          />
        </Field>

        {theme.bg.type === "image" ? (
          <>
            <Field label="Imagen de fondo" hint="Funciona mejor una foto vertical. Se achica sola antes de subirse.">
              <ImageField value={theme.bg.image} onChange={(v) => setT("bg", { image: v })} max={1800} emptyText="Elegí una foto" onError={onError} />
            </Field>
            <Range label="Oscurecer la imagen" value={theme.bg.overlay} min={0} max={85} unit="%" onChange={(v) => setT("bg", { overlay: v })} />
            <div className="mk-bio-grid2">
              <ColorField label="Color mientras carga" value={theme.bg.color} onChange={(v) => setT("bg", { color: v })} />
            </div>
          </>
        ) : (
          <div className="mk-bio-grid2">
            <ColorField label={theme.bg.type === "gradient" ? "Color de arriba" : "Color de fondo"} value={theme.bg.color} onChange={(v) => setT("bg", { color: v })} />
            {theme.bg.type === "gradient" ? (
              <ColorField label="Color de abajo" value={theme.bg.color2} onChange={(v) => setT("bg", { color2: v })} />
            ) : null}
          </div>
        )}
        {theme.bg.type === "gradient" ? (
          <Range label="Dirección del degradado" value={theme.bg.angle} min={0} max={360} step={15} unit="°" onChange={(v) => setT("bg", { angle: v })} />
        ) : null}

        <Field label="Textura">
          <Tiles
            cols={5}
            label="Textura"
            value={theme.bg.pattern}
            onChange={(v) => setT("bg", { pattern: v })}
            options={[
              { id: "none", label: "Ninguna" },
              { id: "dots", label: "Puntos" },
              { id: "grid", label: "Cuadrícula" },
              { id: "lines", label: "Líneas" },
              { id: "noise", label: "Grano" },
            ].map((o) => ({ ...o, preview: <span className="mk-bio-pv-fill" style={{ background: "#fdf5ec", ...pattern[o.id] }} /> }))}
          />
        </Field>
      </Section>

      <Section icon="Aa" title="Textos y fuentes" hint="Tipografías, tamaño del nombre y colores del texto.">
        <Field label="Fuente del nombre">
          <Tiles cols={6} label="Fuente del nombre" value={theme.font.title} onChange={(v) => setT("font", { title: v })} options={fontTiles("title")} />
        </Field>
        <div className="mk-bio-inline">
          <Field label="Tamaño del nombre">
            <Segmented label="Tamaño del nombre" value={theme.font.titleSize} onChange={(v) => setT("font", { titleSize: v })} options={SIZES} />
          </Field>
          <Toggle label="Nombre en cursiva" checked={theme.font.titleItalic} onChange={(v) => setT("font", { titleItalic: v })} />
        </div>
        <Field label="Fuente del resto (bio y botones)">
          <Tiles cols={6} label="Fuente del texto" value={theme.font.body} onChange={(v) => setT("font", { body: v })} options={fontTiles("body")} />
        </Field>
        <div className="mk-bio-grid3">
          <ColorField label="Nombre" value={theme.colors.title} onChange={(v) => setT("colors", { title: v })} />
          <ColorField label="Bio y textos" value={theme.colors.text} onChange={(v) => setT("colors", { text: v })} />
          <ColorField label="Acento" value={theme.colors.accent} onChange={(v) => setT("colors", { accent: v })} />
        </div>
        <p className="mk-bio-hint">El acento se usa en el @usuario, los íconos y las flechas de los botones.</p>
        {theme.bg.type !== "image" ? (
          <>
            <ContrastWarn fg={theme.colors.title} bg={bgSolid} what="el nombre" />
            <ContrastWarn fg={theme.colors.text} bg={bgSolid} what="la bio" />
          </>
        ) : null}
      </Section>

      <Section icon="▭" title="Botones" hint="Estilo, forma, colores y qué pasa al pasar el mouse.">
        <Field label="Estilo">
          <Tiles
            cols={5}
            label="Estilo de botón"
            value={b.style}
            onChange={(v) => setT("button", { style: v })}
            options={[
              { id: "solid", label: "Relleno" },
              { id: "outline", label: "Contorno" },
              { id: "soft", label: "Suave" },
              { id: "shadow", label: "Sombra dura" },
              { id: "glass", label: "Vidrio" },
            ].map((o) => ({ ...o, preview: btnPv(o.id) }))}
          />
        </Field>
        <Field label="Forma">
          <Tiles
            cols={3}
            label="Forma de botón"
            value={b.shape}
            onChange={(v) => setT("button", { shape: v })}
            options={[
              { id: "square", label: "Recta", preview: shapePv(3) },
              { id: "rounded", label: "Redondeada", preview: shapePv(8) },
              { id: "pill", label: "Píldora", preview: shapePv(999) },
            ]}
          />
        </Field>
        <div className="mk-bio-grid2">
          <ColorField label={b.style === "outline" ? "Color del borde" : "Color del botón"} value={b.bg} onChange={(v) => setT("button", { bg: v })} />
          <ColorField label="Color del texto" value={b.fg} onChange={(v) => setT("button", { fg: v })} />
        </div>
        {b.style === "solid" || b.style === "shadow" ? <ContrastWarn fg={b.fg} bg={b.bg} what="el texto de los botones" /> : null}
        {(b.style === "outline" || b.style === "soft") && theme.bg.type !== "image" ? (
          <ContrastWarn fg={b.fg} bg={bgSolid} what="el texto de los botones" />
        ) : null}
        <div className="mk-bio-inline">
          <Field label="Tamaño">
            <Segmented label="Tamaño de botón" value={b.size} onChange={(v) => setT("button", { size: v })} options={SIZES} />
          </Field>
          <Field label="Texto">
            <Segmented
              label="Alineación del texto"
              value={b.align}
              onChange={(v) => setT("button", { align: v })}
              options={[
                { id: "left", label: "A la izquierda" },
                { id: "center", label: "Centrado" },
              ]}
            />
          </Field>
          <Field label="Espacio entre botones">
            <Segmented
              label="Espacio entre botones"
              value={theme.extras.spacing}
              onChange={(v) => setT("extras", { spacing: v })}
              options={[
                { id: "s", label: "Poco" },
                { id: "m", label: "Normal" },
                { id: "l", label: "Mucho" },
              ]}
            />
          </Field>
        </div>
        <div className="mk-bio-toggles">
          <Toggle label="Flecha a la derecha" checked={b.arrow} onChange={(v) => setT("button", { arrow: v })} />
          <Toggle label="Ícono dentro de una burbuja" checked={b.iconBubble} onChange={(v) => setT("button", { iconBubble: v })} />
          {b.style !== "shadow" ? <Toggle label="Sombra suave" checked={b.shadow} onChange={(v) => setT("button", { shadow: v })} /> : null}
        </div>
        <Field label="Al pasar el mouse (o tocar)">
          <Segmented
            label="Efecto al pasar el mouse"
            value={b.hover}
            onChange={(v) => setT("button", { hover: v })}
            options={[
              { id: "lift", label: "Sube" },
              { id: "grow", label: "Se agranda" },
              { id: "glow", label: "Brilla" },
              { id: "none", label: "Nada" },
            ]}
          />
        </Field>
      </Section>

      <Section icon="★" title="Botón destacado" hint="El que marcás con la estrella en Botones: el que más querés que toquen.">
        <div className="mk-bio-grid2">
          <ColorField label="Color del botón" value={theme.featured.bg} onChange={(v) => setT("featured", { bg: v })} />
          <ColorField label="Color del texto" value={theme.featured.fg} onChange={(v) => setT("featured", { fg: v })} />
        </div>
        <ContrastWarn fg={theme.featured.fg} bg={theme.featured.bg} what="el texto del destacado" />
        <Field label="Efecto para llamar la atención">
          <Segmented
            label="Efecto del destacado"
            value={theme.featured.effect}
            onChange={(v) => setT("featured", { effect: v })}
            options={[
              { id: "none", label: "Ninguno" },
              { id: "shine", label: "Brillo que pasa" },
              { id: "pulse", label: "Late" },
              { id: "wiggle", label: "Se sacude" },
            ]}
          />
        </Field>
        {!links.some((l) => l.featured) ? (
          <p className="mk-bio-hint">Todavía no destacaste ningún botón: tocá ☆ en la pestaña Botones.</p>
        ) : null}
      </Section>

      <Section icon="↯" title="Movimiento" hint="Animación al abrir la página.">
        <Toggle
          label="Entrada animada"
          hint="Los bloques aparecen uno atrás del otro al abrir la página. Se apaga sola si la persona pidió menos movimiento en su celu."
          checked={theme.extras.animateIn}
          onChange={(v) => setT("extras", { animateIn: v })}
        />
      </Section>
    </div>
  );
}
