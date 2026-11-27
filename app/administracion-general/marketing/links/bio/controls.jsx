"use client";
// Controles del editor de la página de bio: secciones plegables, selector de color con
// la paleta de la marca, opciones visuales, interruptores, deslizadores y subida de imagen.
import { useEffect, useId, useRef, useState } from "react";
import { BRAND_SWATCHES, HEX_RE } from "@/lib/marketing/links/theme";

export function Section({ icon, title, hint, defaultOpen = false, children }) {
  return (
    <details className="mk-bio-sec" open={defaultOpen || undefined}>
      <summary>
        <span className="mk-bio-sec-ico" aria-hidden="true">
          {icon}
        </span>
        <span className="mk-bio-sec-txt">
          <b>{title}</b>
          {hint ? <small>{hint}</small> : null}
        </span>
        <span className="mk-bio-chev" aria-hidden="true" />
      </summary>
      <div className="mk-bio-sec-body">{children}</div>
    </details>
  );
}

export function Field({ label, hint, counter, children }) {
  return (
    <div className="mk-bio-field">
      {label || counter ? (
        <div className="mk-bio-field-head">
          {label ? <span className="mk-bio-label">{label}</span> : <span />}
          {counter ? <span className="mk-bio-counter">{counter}</span> : null}
        </div>
      ) : null}
      {children}
      {hint ? <p className="mk-bio-hint">{hint}</p> : null}
    </div>
  );
}

/** Opciones visuales en grilla (cada una con un dibujito arriba). */
export function Tiles({ value, options, onChange, cols = 4, label }) {
  return (
    <div className="mk-bio-tiles" style={{ "--cols": cols }} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          className={`mk-bio-tile${value === o.id ? " is-on" : ""}`}
          onClick={() => onChange(o.id)}
          title={o.hint || o.label}
        >
          {o.preview ? <span className="mk-bio-tile-pv">{o.preview}</span> : null}
          <span className="mk-bio-tile-label">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Opciones cortas en una sola fila (Chico / Mediano / Grande). */
export function Segmented({ value, options, onChange, label }) {
  return (
    <div className="mk-bio-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          className={value === o.id ? "is-on" : ""}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }) {
  const id = useId();
  return (
    <label className="mk-bio-toggle" htmlFor={id}>
      <span className="mk-bio-toggle-txt">
        <span>{label}</span>
        {hint ? <small>{hint}</small> : null}
      </span>
      <input id={id} type="checkbox" role="switch" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="mk-bio-switch" aria-hidden="true" />
    </label>
  );
}

export function Range({ label, value, min, max, step = 1, unit = "", onChange }) {
  return (
    <Field label={label} counter={`${value}${unit}`}>
      <input
        className="mk-bio-range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ "--pct": `${((value - min) / (max - min)) * 100}%` }}
      />
    </Field>
  );
}

/** Color: muestra + código. Al tocar la muestra abre la paleta de la marca. */
export function ColorField({ label, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef(null);

  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (!open) return;
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const typeHex = (v) => {
    let s = v.trim();
    if (s && !s.startsWith("#")) s = `#${s}`;
    setDraft(s);
    if (HEX_RE.test(s)) onChange(s.toLowerCase());
  };

  return (
    <div className="mk-bio-color" ref={ref}>
      <span className="mk-bio-label">{label}</span>
      <div className="mk-bio-color-row">
        <button
          type="button"
          className="mk-bio-swatch"
          style={{ background: value }}
          onClick={() => setOpen((o) => !o)}
          aria-label={`Elegir ${label.toLowerCase()}`}
          aria-expanded={open}
        />
        <input
          className="mk-bio-hex"
          value={draft}
          maxLength={7}
          spellCheck={false}
          onChange={(e) => typeHex(e.target.value)}
          onBlur={() => setDraft(value)}
          aria-label={`${label} (código)`}
        />
      </div>
      {open && (
        <div className="mk-bio-pop" role="dialog" aria-label={label}>
          <div className="mk-bio-pop-title">Colores de la marca</div>
          <div className="mk-bio-pop-grid">
            {BRAND_SWATCHES.map((s) => (
              <button
                key={s.hex}
                type="button"
                title={s.label}
                aria-label={s.label}
                className={`mk-bio-dot${s.hex === value ? " is-on" : ""}`}
                style={{ background: s.hex }}
                onClick={() => {
                  onChange(s.hex);
                  setOpen(false);
                }}
              />
            ))}
          </div>
          <label className="mk-bio-pop-custom">
            <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />
            <span>Otro color…</span>
          </label>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- contraste */

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function contrast(a, b) {
  if (!HEX_RE.test(a || "") || !HEX_RE.test(b || "")) return 21;
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** Aviso si dos colores casi no se distinguen (texto difícil de leer). */
export function ContrastWarn({ fg, bg, what = "el texto" }) {
  const r = contrast(fg, bg);
  if (r >= 3) return null;
  return (
    <p className="mk-bio-warn" role="status">
      ⚠ Poco contraste: {what} puede costar leerse ({r.toFixed(1)}:1). Probá un color más oscuro o más claro.
    </p>
  );
}

/* ---------------------------------------------------------------- imágenes */

async function shrink(file, max) {
  if (!file.type?.startsWith("image/")) throw new Error("Elegí una imagen (JPG, PNG o WebP)");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("No pude leer la imagen"));
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/webp", 0.86));
    if (blob && blob.type === "image/webp") return blob;
    return await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.88));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function uploadBioImage(file, max) {
  const blob = await shrink(file, max);
  const form = new FormData();
  form.append("file", blob, blob.type === "image/webp" ? "imagen.webp" : "imagen.jpg");
  const res = await fetch("/api/admin/marketing/links/upload", { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "No se pudo subir la imagen");
  return data.url;
}

/** Imagen: miniatura, subir desde la compu (o arrastrar), quitar o pegar una URL. */
export function ImageField({ value, onChange, max = 1600, round = false, emptyText = "Sin imagen", onError }) {
  const [busy, setBusy] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [over, setOver] = useState(false);
  const fileRef = useRef(null);

  async function onFile(file) {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadBioImage(file, max));
    } catch (e) {
      onError?.(e.message);
    }
    setBusy(false);
  }

  return (
    <div
      className={`mk-bio-img${over ? " is-over" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onFile(e.dataTransfer.files?.[0]);
      }}
    >
      <div className={`mk-bio-img-thumb${round ? " is-round" : ""}`}>
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" />
        ) : (
          <span>{emptyText}</span>
        )}
        {busy ? <span className="mk-bio-img-busy">Subiendo…</span> : null}
      </div>
      <div className="mk-bio-img-actions">
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        <button type="button" className="adm-btn adm-btn-sm adm-btn-primary" onClick={() => fileRef.current?.click()} disabled={busy}>
          {value ? "Cambiar imagen" : "Subir imagen"}
        </button>
        {value ? (
          <button type="button" className="adm-btn adm-btn-sm adm-btn-secondary" onClick={() => onChange("")} disabled={busy}>
            Quitar
          </button>
        ) : null}
        <button type="button" className="mk-bio-linkbtn" onClick={() => setShowUrl((s) => !s)}>
          {showUrl ? "Ocultar URL" : "Usar una URL"}
        </button>
        <p className="mk-bio-hint" style={{ width: "100%", margin: 0 }}>
          También podés arrastrar la imagen hasta acá.
        </p>
        {showUrl ? (
          <input
            className="adm-input"
            style={{ marginBottom: 0 }}
            placeholder="https://… o /ruta-del-sitio.webp"
            value={value || ""}
            onChange={(e) => onChange(e.target.value.trim())}
          />
        ) : null}
      </div>
    </div>
  );
}
