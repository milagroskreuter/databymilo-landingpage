"use client";
// Formularios del panel lateral del calendario: cargar/editar algo a mano
// (los campos cambian según la categoría) y bloquear días.
import { useState } from "react";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/calendar-entries";
import { diffDaysKey } from "@/lib/marketing/content/dates";
import { longDay } from "./calendarUtils";

// Campos que ya van en el título o en el encabezado, así no se repiten abajo
const SHOWN_ELSEWHERE = new Set(["title", "product", "with", "network", "format", "kind", "link", "end_time"]);

/** Resto de los datos de algo cargado a mano (modalidad, lugar, notas…). */
export function EntryDetails({ category, fields }) {
  const defs = CATEGORIES[category]?.fields || [];
  const rows = defs.filter((d) => !SHOWN_ELSEWHERE.has(d.key) && fields?.[d.key]);
  if (!rows.length) return null;
  return (
    <dl className="cal-details">
      {rows.map((d) => {
        const v = fields[d.key];
        return (
          <div key={d.key} className={d.type === "textarea" ? "is-long" : ""}>
            <dt>{d.label}</dt>
            <dd>
              {d.type === "date" ? longDay(v)
                : d.type === "url" || /^https?:\/\//i.test(v)
                  ? <a href={v} target="_blank" rel="noopener noreferrer">{v}</a>
                  : v}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function EntryForm({ initial, onSave, onCancel, onDelete }) {
  const [category, setCategory] = useState(initial.category);
  const [day, setDay] = useState(initial.day);
  const [time, setTime] = useState(initial.time || "");
  const [fields, setFields] = useState(initial.fields || {});
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);
  const cat = category && CATEGORIES[category];
  const setField = (k, v) => setFields((f) => ({ ...f, [k]: v }));

  async function submit(ev) {
    ev.preventDefault();
    const missing = cat.fields.find((d) => d.required && !String(fields[d.key] || "").trim());
    if (missing) { setErr(`Completá “${missing.label}”`); return; }
    if (!day) { setErr("Falta el día"); return; }
    setSaving(true);
    setErr(null);
    // Solo se mandan los campos de la categoría elegida
    const clean = Object.fromEntries(cat.fields.map((d) => [d.key, fields[d.key] || ""]));
    const e = await onSave({ id: initial.id, category, day, time: time || null, fields: clean });
    if (e) { setErr(e); setSaving(false); }
  }

  async function remove() {
    if (!confirm("¿Borrar esto del calendario?")) return;
    setSaving(true);
    const e = await onDelete();
    if (e) { setErr(e); setSaving(false); }
  }

  return (
    <form onSubmit={submit} className="cal-form">
      <div className="cal-field-label">¿Qué es?</div>
      <div className="cal-cats" role="radiogroup" aria-label="Categoría">
        {CATEGORY_KEYS.map((k) => {
          const c = CATEGORIES[k];
          const on = category === k;
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={on}
              className={`cal-cat${on ? " is-on" : ""}`}
              style={on ? { background: c.color, borderColor: c.color, color: "#fff" } : { borderColor: c.color, color: c.color }}
              onClick={() => { setCategory(k); setErr(null); }}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {cat && (
        <>
          <div className="cal-form-row">
            <label className="cal-field">
              <span className="cal-field-label">Día *</span>
              <input type="date" className="adm-input" value={day} onChange={(e) => setDay(e.target.value)} required />
            </label>
            <label className="cal-field">
              <span className="cal-field-label">Hora <span className="cal-hint">vacío = todo el día</span></span>
              <input type="time" className="adm-input" value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
          </div>
          {cat.fields.map((d) => (
            <label key={d.key} className="cal-field">
              <span className="cal-field-label">{d.label}{d.required ? " *" : ""}</span>
              {d.type === "select" ? (
                <select className="adm-select" value={fields[d.key] || ""} onChange={(e) => setField(d.key, e.target.value)} required={d.required}>
                  <option value="">{d.required ? "Elegí…" : "—"}</option>
                  {d.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : d.type === "textarea" ? (
                <textarea className="adm-textarea" style={{ minHeight: 80 }} value={fields[d.key] || ""} onChange={(e) => setField(d.key, e.target.value)} />
              ) : (
                <input
                  type={d.type === "url" ? "text" : d.type}
                  inputMode={d.type === "url" ? "url" : undefined}
                  className="adm-input"
                  placeholder={d.placeholder || ""}
                  value={fields[d.key] || ""}
                  onChange={(e) => setField(d.key, e.target.value)}
                  required={d.required}
                />
              )}
            </label>
          ))}
          {err && <div className="adm-alert adm-alert-error" style={{ marginBottom: 12 }}>{err}</div>}
          <div className="cal-form-actions">
            <button type="submit" className="adm-btn adm-btn-primary adm-btn-sm" disabled={saving}>
              {saving ? "Guardando…" : "Guardar"}
            </button>
            <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={onCancel} disabled={saving}>Cancelar</button>
            <div style={{ flex: 1 }} />
            {onDelete && (
              <button type="button" className="adm-btn adm-btn-danger adm-btn-sm" onClick={remove} disabled={saving}>Borrar</button>
            )}
          </div>
        </>
      )}
    </form>
  );
}

/** Bloquear un día o un rango (vacaciones, viaje, descanso…). */
export function BlockForm({ initialDay, today, onSave, onCancel }) {
  const [from, setFrom] = useState(initialDay);
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);
  const span = from && to ? diffDaysKey(from, to) + 1 : 1;

  async function submit(ev) {
    ev.preventDefault();
    if (!from) { setErr("Elegí desde qué día"); return; }
    if (to && to < from) { setErr("“Hasta” no puede ser antes que “desde”"); return; }
    setSaving(true);
    setErr(null);
    const e = await onSave(from, to || from, reason);
    if (e) { setErr(e); setSaving(false); }
  }

  return (
    <form onSubmit={submit} className="cal-form">
      <p className="cal-muted-p">
        Ese día no publicás en ningún lado ni mandás nada. No se marca como “falta” y te aviso si quedó algo programado.
      </p>
      <div className="cal-form-row">
        <label className="cal-field">
          <span className="cal-field-label">Desde *</span>
          <input type="date" className="adm-input" min={today} value={from} onChange={(e) => setFrom(e.target.value)} required />
        </label>
        <label className="cal-field">
          <span className="cal-field-label">Hasta <span className="cal-hint">opcional</span></span>
          <input type="date" className="adm-input" min={from || today} value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <label className="cal-field">
        <span className="cal-field-label">Motivo <span className="cal-hint">opcional</span></span>
        <input
          type="text"
          className="adm-input"
          maxLength={200}
          placeholder="Vacaciones, viaje, descanso…"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      {err && <div className="adm-alert adm-alert-error" style={{ marginBottom: 12 }}>{err}</div>}
      <div className="cal-form-actions">
        <button type="submit" className="adm-btn adm-btn-primary adm-btn-sm" disabled={saving}>
          {saving ? "Guardando…" : span > 1 ? `Bloquear ${span} días` : "Bloquear día"}
        </button>
        <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={onCancel} disabled={saving}>Cancelar</button>
      </div>
    </form>
  );
}
