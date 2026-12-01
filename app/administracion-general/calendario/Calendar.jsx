"use client";
// Calendario general del hub: en un mes junta la carta del domingo, Edición
// Corpo, lo programado en Meta y lo que Milo carga a mano (cada publicación con
// el color de su app; la carta y la corpo en tonos vino). Marca los envíos fijos que faltan, los días "no mando" y
// los días bloqueados (ese día no se publica ni se manda nada).
//
// Pantalla: avisos arriba (solo si hay algo que mirar), barra con mes y filtros,
// grilla a la izquierda y panel lateral a la derecha (próximos días, detalle de
// un día o formularios).
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { arDateKey, arTime, addDaysKey, weekStartKey, weekdayOfKey, diffDaysKey } from "@/lib/marketing/content/dates";
import {
  FIXED, LOOKS, LOOK_KEYS, MONTHS, longDay, shortDay, relDays, nextWeekdays, timeText, chipTime, buildItems,
} from "./calendarUtils";
import { EntryForm, EntryDetails, BlockForm } from "./EntryForm";

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const LOOKAHEAD_WEEKS = 8; // cuánto hacia adelante se buscan faltantes
const UPCOMING_DAYS = 14; // cuántos días muestra "Próximos"
const MAX_CHIPS = 3; // chips por día antes de "+N más"
const MAX_PILLS = 4; // fechas faltantes a la vista antes de "+N"
const HIDDEN_KEY = "cal_hidden_sources";

export default function Calendar({
  broadcasts, corpo, socialPosts, entries, skips, blocked,
  skipsAvailable = true, entriesAvailable = true, blockedAvailable = true,
  loading, onReload, onToggleSkip, onSaveEntry, onDeleteEntry, onSetBlocked, sideFooter,
}) {
  const today = arDateKey();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(null);
  // Panel lateral: null = próximos días · { mode: "day" } · { mode: "entry", entry } · { mode: "block", day }
  const [side, setSide] = useState(null);
  const [hidden, setHidden] = useState(() => new Set());
  const [busy, setBusy] = useState(null);
  const [expanded, setExpanded] = useState(() => new Set()); // avisos con todas las fechas a la vista
  const sideRef = useRef(null);
  const toggleExpanded = (k) => setExpanded((prev) => {
    const next = new Set(prev);
    next.has(k) ? next.delete(k) : next.add(k);
    return next;
  });

  // Filtros: se recuerdan en el navegador
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HIDDEN_KEY) || "[]");
      if (Array.isArray(saved)) setHidden(new Set(saved));
    } catch {}
  }, []);
  function toggleSource(k) {
    setHidden((prev) => {
      const next = new Set(prev);
      next.has(k) ? next.delete(k) : next.add(k);
      try { localStorage.setItem(HIDDEN_KEY, JSON.stringify([...next])); } catch {}
      return next;
    });
  }

  const allItems = useMemo(
    () => buildItems({ broadcasts, corpo, socialPosts, entries }),
    [broadcasts, corpo, socialPosts, entries]
  );
  const byDay = useMemo(() => {
    const map = {};
    for (const it of allItems) if (!hidden.has(it.look)) (map[it.day] ||= []).push(it);
    return map;
  }, [allItems, hidden]);
  // Para los avisos se mira todo, aunque esté filtrado
  const allByDay = useMemo(() => {
    const map = {};
    for (const it of allItems) (map[it.day] ||= []).push(it);
    return map;
  }, [allItems]);

  const skipSet = useMemo(() => new Set(skips.map((s) => `${s.day}|${s.list}`)), [skips]);
  const blockedMap = useMemo(() => Object.fromEntries(blocked.map((b) => [b.day, b])), [blocked]);
  const isSkipped = (day, list) => skipSet.has(`${day}|${list}`);
  const isBlocked = (day) => Boolean(blockedMap[day]);
  const hasScheduled = (day, list) => (allByDay[day] || []).some((it) => it.src === list && it.kind === "scheduled");

  const isMissing = (day, list) =>
    !loading && day >= today && weekdayOfKey(day) === FIXED[list].weekday
    && !hasScheduled(day, list) && !isSkipped(day, list) && !isBlocked(day);

  // Algo pendiente de salir en un día bloqueado (no cuenta lo que ya salió)
  const conflictsOf = (day) => (isBlocked(day) && day >= today
    ? (allByDay[day] || []).filter((it) => it.kind !== "sent")
    : []);

  const missing = Object.fromEntries(Object.keys(FIXED).map((list) => [
    list, nextWeekdays(today, FIXED[list].weekday, LOOKAHEAD_WEEKS).filter((d) => isMissing(d, list)),
  ]));
  const conflictDays = blocked.map((b) => b.day).filter((d) => conflictsOf(d).length > 0);

  const days = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    const end = addDaysKey(weekStartKey(last), 6);
    const out = [];
    for (let k = weekStartKey(`${month}-01`); k <= end; k = addDaysKey(k, 1)) out.push(k);
    return out;
  }, [month]);

  function shiftMonth(delta) {
    const [y, m] = month.split("-").map(Number);
    setMonth(new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7));
  }

  function showSide(next) {
    setSide(next);
    // En pantallas chicas el panel queda abajo de la grilla: lo traemos a la vista
    if (next && typeof window !== "undefined" && window.innerWidth < 1000) {
      setTimeout(() => sideRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
    }
  }

  function openDay(day) {
    if (selected === day && side?.mode === "day") { setSelected(null); setSide(null); return; }
    setMonth(day.slice(0, 7));
    setSelected(day);
    showSide({ mode: "day" });
  }

  function openNew(day) {
    const d = day || (selected && selected >= today ? selected : today);
    showSide({ mode: "entry", entry: { category: null, day: d, time: "", fields: {} } });
  }

  function openBlock(day) {
    const d = day || (selected && selected >= today ? selected : today);
    showSide({ mode: "block", day: d });
  }

  function closeSide() {
    setSide(selected ? { mode: "day" } : null);
    if (side?.mode === "day") { setSelected(null); setSide(null); }
  }

  async function toggleSkip(day, list, skip) {
    setBusy(`${day}|${list}`);
    try { await onToggleSkip(day, list, skip); } finally { setBusy(null); }
  }

  async function unblock(day) {
    setBusy(`block|${day}`);
    const err = await onSetBlocked(day, day, false);
    setBusy(null);
    if (err) alert(err);
  }

  const canAdd = Boolean(onSaveEntry) && entriesAvailable;
  const canBlock = Boolean(onSetBlocked) && blockedAvailable;
  const canSkip = Boolean(onToggleSkip) && skipsAvailable;
  const [y, m] = month.split("-").map(Number);
  const monthLabel = `${MONTHS[m - 1]} ${y}`;
  const allClear = !loading && !missing.carta.length && !missing.corpo.length && !conflictDays.length;

  return (
    <div className="cal">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* ── Avisos: solo lo que necesita atención ── */}
      <div className={`cal-attn${allClear ? " is-ok" : ""}`} aria-live="polite">
        {loading ? (
          <span className="cal-attn-muted">Cargando…</span>
        ) : allClear ? (
          <span>✓ Todo en orden: carta y corpo cubiertas las próximas {LOOKAHEAD_WEEKS} semanas.</span>
        ) : (
          <>
            {Object.entries(FIXED).map(([list, cfg]) => {
              const all = missing[list];
              if (!all.length) return null;
              const open = expanded.has(list);
              const shown = open ? all : all.slice(0, MAX_PILLS);
              return (
                <div key={list} className="cal-attn-group">
                  <span className="cal-attn-label"><i className="cal-dot" style={{ background: LOOKS[list].color }} /> Falta {cfg.short}</span>
                  {shown.map((d) => (
                    <button key={d} type="button" className="cal-pill is-warn" onClick={() => openDay(d)} title={`Ver el ${longDay(d)}`}>
                      {shortDay(d)}
                    </button>
                  ))}
                  {all.length > MAX_PILLS && (
                    <button type="button" className="cal-text-btn" onClick={() => toggleExpanded(list)}>
                      {open ? "ver menos" : `+${all.length - MAX_PILLS}`}
                    </button>
                  )}
                </div>
              );
            })}
            {conflictDays.length > 0 && (
              <div className="cal-attn-group">
                <span className="cal-attn-label">⛔ Programado en día bloqueado</span>
                {conflictDays.map((d) => (
                  <button key={d} type="button" className="cal-pill is-danger" onClick={() => openDay(d)} title={`Ver el ${longDay(d)}`}>
                    {shortDay(d)}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {(!skipsAvailable || !entriesAvailable || !blockedAvailable) && (
        <div className="adm-alert adm-alert-error" style={{ marginBottom: 12 }}>
          Faltan tablas en Supabase:{" "}
          {[!skipsAvailable && "newsletter_skip_days", !entriesAvailable && "newsletter_calendar_entries", !blockedAvailable && "calendar_blocked_days"]
            .filter(Boolean).map((t) => <code key={t} style={{ marginRight: 6 }}>{t}</code>)}
        </div>
      )}

      {/* ── Barra: mes + acciones ── */}
      <div className="cal-bar">
        <div className="cal-month">
          <button type="button" className="cal-icon-btn" onClick={() => shiftMonth(-1)} aria-label="Mes anterior">‹</button>
          <h2>{monthLabel}</h2>
          <button type="button" className="cal-icon-btn" onClick={() => shiftMonth(1)} aria-label="Mes siguiente">›</button>
          {month !== today.slice(0, 7) && (
            <button type="button" className="cal-text-btn" onClick={() => setMonth(today.slice(0, 7))}>Hoy</button>
          )}
        </div>
        <div className="cal-actions">
          {onReload && (
            <button type="button" className="cal-icon-btn" onClick={onReload} disabled={loading} title="Volver a cargar" aria-label="Volver a cargar">↻</button>
          )}
          {canBlock && (
            <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={() => openBlock()}>⛔ Bloquear días</button>
          )}
          {canAdd && (
            <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={() => openNew()}>+ Agregar</button>
          )}
        </div>
      </div>

      {/* ── Filtros (también hacen de referencia de colores) ── */}
      <div className="cal-filters" role="group" aria-label="Qué mostrar">
        {LOOK_KEYS.filter((k) => k === "carta" || k === "corpo" || hidden.has(k) || allItems.some((it) => it.look === k)).map((k) => {
          const s = LOOKS[k];
          const on = !hidden.has(k);
          const count = allItems.filter((it) => it.look === k && it.day.startsWith(month)).length;
          return (
            <button
              key={k}
              type="button"
              className={`cal-filter${on ? "" : " is-off"}`}
              aria-pressed={on}
              onClick={() => toggleSource(k)}
              title={`${on ? "Ocultar" : "Mostrar"}: ${s.long}`}
            >
              <AppBadge look={k} off={!on} />
              {s.label}
              {count > 0 && <span className="cal-filter-n">{count}</span>}
            </button>
          );
        })}
        {hidden.size > 0 && (
          <button type="button" className="cal-text-btn" onClick={() => { setHidden(new Set()); try { localStorage.removeItem(HIDDEN_KEY); } catch {} }}>
            Mostrar todo
          </button>
        )}
      </div>

      <div className="cal-layout">
        {/* ── Grilla ── */}
        <div className="cal-main">
          <div className="cal-grid" aria-label={`Calendario de ${monthLabel}`}>
            {WEEKDAYS.map((w, i) => (
              <div key={w} className={`cal-head${i === 6 || i === 1 ? " is-fixed" : ""}`}>{w}</div>
            ))}
            {days.map((k) => {
              const list = byDay[k] || [];
              const blockedDay = blockedMap[k];
              const missCarta = isMissing(k, "carta");
              const missCorpo = isMissing(k, "corpo");
              const conflict = conflictsOf(k).length > 0;
              const skipped = Object.keys(FIXED).filter((l) => isSkipped(k, l));
              const cls = [
                "cal-day",
                k.slice(0, 7) === month ? "" : "is-out",
                k < today ? "is-past" : "",
                k === today ? "is-today" : "",
                blockedDay ? "is-blocked" : "",
                conflict ? "is-conflict" : "",
                missCarta || missCorpo ? "is-missing" : "",
                selected === k ? "is-selected" : "",
              ].filter(Boolean).join(" ");
              const extra = list.length - MAX_CHIPS;
              return (
                <button
                  type="button"
                  key={k}
                  className={cls}
                  onClick={() => openDay(k)}
                  aria-pressed={selected === k}
                  aria-label={`${longDay(k)}${blockedDay ? ", bloqueado" : ""}${list.length ? `, ${list.length} cosa(s)` : ""}${missCarta ? ", falta carta" : ""}${missCorpo ? ", falta corpo" : ""}`}
                >
                  <span className="cal-day-top">
                    <span className="cal-num">{Number(k.slice(8))}</span>
                    {blockedDay && <span className="cal-block-tag" title={blockedDay.reason || "Día bloqueado"}>⛔ {blockedDay.reason || "Bloqueado"}</span>}
                  </span>
                  {list.slice(0, extra > 0 ? MAX_CHIPS - 1 : MAX_CHIPS).map((it) => (
                    <Chip key={it.id} it={it} />
                  ))}
                  {extra > 0 && <span className="cal-more">+{extra + 1} más</span>}
                  {(missCarta || missCorpo) && (
                    <span className="cal-flag is-missing">Falta {[missCarta && "carta", missCorpo && "corpo"].filter(Boolean).join(" y ")}</span>
                  )}
                  {skipped.length > 0 && !blockedDay && (
                    <span className="cal-flag is-skip">Sin {skipped.map((l) => FIXED[l].short).join(" ni ")}</span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="cal-legend">
            <span><i className="cal-dot is-sent" /> Ya salió</span>
            <span><i className="cal-dot is-missing" /> Falta un envío fijo</span>
            <span><i className="cal-dot is-blocked" /> Día bloqueado</span>
          </div>
        </div>

        {/* ── Panel lateral ── */}
        <aside className="cal-side" ref={sideRef}>
          {side?.mode === "entry" ? (
            <SidePanel title={side.entry.id ? "Editar" : "Agregar al calendario"} onClose={closeSide}>
              <EntryForm
                key={side.entry.id || `new-${side.entry.day}`}
                initial={side.entry}
                onCancel={closeSide}
                onSave={async (en) => {
                  const err = await onSaveEntry(en);
                  if (!err) { setMonth(en.day.slice(0, 7)); setSelected(en.day); setSide({ mode: "day" }); }
                  return err;
                }}
                onDelete={side.entry.id && onDeleteEntry ? async () => {
                  const err = await onDeleteEntry(side.entry.id);
                  if (!err) setSide(selected ? { mode: "day" } : null);
                  return err;
                } : null}
              />
            </SidePanel>
          ) : side?.mode === "block" ? (
            <SidePanel title="Bloquear días" onClose={closeSide}>
              <BlockForm
                key={side.day}
                initialDay={side.day}
                today={today}
                onCancel={closeSide}
                onSave={async (from, to, reason) => {
                  const err = await onSetBlocked(from, to, true, reason);
                  if (!err) { setMonth(from.slice(0, 7)); setSelected(from); setSide({ mode: "day" }); }
                  return err;
                }}
              />
            </SidePanel>
          ) : side?.mode === "day" && selected ? (
            <SidePanel title={longDay(selected)} sub={relDays(diffDaysKey(today, selected))} onClose={closeSide}>
              <DayDetail
                day={selected}
                today={today}
                items={allByDay[selected] || []}
                hidden={hidden}
                blockedDay={blockedMap[selected]}
                conflicts={conflictsOf(selected)}
                isSkipped={isSkipped}
                busy={busy}
                canSkip={canSkip}
                canAdd={canAdd}
                canBlock={canBlock}
                onToggleSkip={toggleSkip}
                onUnblock={unblock}
                onBlock={() => openBlock(selected)}
                onAdd={() => openNew(selected)}
                onEdit={(en) => showSide({ mode: "entry", entry: { ...en, time: en.time || "" } })}
              />
            </SidePanel>
          ) : (
            <SidePanel title={`Próximos ${UPCOMING_DAYS} días`}>
              <Upcoming today={today} byDay={byDay} blockedMap={blockedMap} loading={loading} onOpen={openDay} />
              {sideFooter}
            </SidePanel>
          )}
        </aside>
      </div>
    </div>
  );
}

/** Cuadradito con la sigla y el color de la app (o de la categoría). */
function AppBadge({ look, off = false, size }) {
  const s = LOOKS[look];
  if (!s) return null;
  return (
    <span
      className={`cal-badge${off ? " is-off" : ""}${size === "lg" ? " is-lg" : ""}`}
      style={off ? { borderColor: s.color, color: s.color } : { background: s.bg || s.color, boxShadow: s.ring ? `inset -2px 0 0 ${s.ring}` : undefined }}
      aria-hidden="true"
    >
      {s.badge}
    </span>
  );
}

function Chip({ it }) {
  const s = LOOKS[it.look];
  const sent = it.kind === "sent";
  const style = sent
    ? { background: "#f1ecee", color: "#8a7a81" }
    : { background: s.bg || s.color, color: "#fff", boxShadow: s.ring ? `inset -3px 0 0 ${s.ring}` : undefined };
  return (
    <span className={`cal-chip is-${it.kind}`} style={{ ...style, "--chip": s.bg || s.color }} title={`${s.long}: ${it.subject} · ${sent ? "ya salió · " : ""}${timeText(it)}`}>
      <span className="cal-chip-badge" style={sent ? { background: s.color } : undefined}>{s.badge}</span>
      {chipTime(it) && <span className="cal-chip-time">{chipTime(it)}</span>}
      <span className="cal-chip-text">{it.subject}</span>
    </span>
  );
}

function SidePanel({ title, sub, onClose, children }) {
  return (
    <div className="cal-panel">
      <div className="cal-panel-head">
        <div>
          <h3>{title}</h3>
          {sub && <div className="cal-panel-sub">{sub}</div>}
        </div>
        {onClose && <button type="button" className="cal-icon-btn" onClick={onClose} aria-label="Cerrar">✕</button>}
      </div>
      {children}
    </div>
  );
}

function ItemRow({ it, onEdit }) {
  const s = LOOKS[it.look];
  const verb = it.kind === "sent" ? "salió" : it.kind === "scheduled" ? "sale" : "";
  const title = it.href
    ? <a href={it.href} target="_blank" rel="noopener noreferrer">{it.subject}</a>
    : it.subject;
  return (
    <li className={`cal-item is-${it.kind}`}>
      <span style={{ opacity: it.kind === "sent" ? 0.45 : 1, marginTop: 1 }}><AppBadge look={it.look} size="lg" /></span>
      <div className="cal-item-body">
        <div className="cal-item-meta">
          <span className="cal-tag" style={{ color: s.color }}>{s.long}</span>
          {verb && `${verb} `}{timeText(it)}
          {it.fields?.end_time && !it.allDay ? ` a ${it.fields.end_time} h` : ""}
          {it.format ? ` · ${it.format}` : ""}
          {it.recipients ? ` · a ${it.recipients} personas` : ""}
        </div>
        <div className="cal-item-title">{title}</div>
        {it.entry && <EntryDetails category={it.src} fields={it.fields} />}
      </div>
      {it.entry && onEdit && (
        <button type="button" className="cal-text-btn" onClick={() => onEdit(it.entry)}>Editar</button>
      )}
    </li>
  );
}

function DayDetail({
  day, today, items, hidden, blockedDay, conflicts, isSkipped, busy, canSkip, canAdd, canBlock,
  onToggleSkip, onUnblock, onBlock, onAdd, onEdit,
}) {
  const past = day < today;
  const wd = weekdayOfKey(day);
  const shown = items.filter((it) => !hidden.has(it.look));
  const hiddenCount = items.length - shown.length;
  const fixedRows = blockedDay ? [] : Object.entries(FIXED).filter(([list, cfg]) => wd === cfg.weekday || isSkipped(day, list));
  // Nota que se publica este día pero el aviso de Corpo sale al día siguiente
  const lateCorpo = items.filter((it) => it.src === "corpo" && it.kind === "scheduled" && it.publish_at && arDateKey(it.publish_at) !== it.day);

  return (
    <>
      {blockedDay && (
        <div className="cal-banner is-blocked">
          <div>
            <strong>⛔ Día bloqueado</strong>
            {blockedDay.reason && <span> · {blockedDay.reason}</span>}
            <div className="cal-banner-sub">Este día no publicás ni mandás nada.</div>
          </div>
          {canBlock && !past && (
            <button type="button" className="cal-text-btn" disabled={busy === `block|${day}`} onClick={() => onUnblock(day)}>Desbloquear</button>
          )}
        </div>
      )}
      {conflicts.length > 0 && (
        <div className="cal-banner is-danger">
          Ojo: {conflicts.length === 1 ? "hay 1 cosa programada" : `hay ${conflicts.length} cosas programadas`} igual. Movelas de día o desbloqueá el día.
        </div>
      )}

      {shown.length === 0 ? (
        <p className="cal-empty">{hiddenCount ? `Nada para mostrar con los filtros (${hiddenCount} oculto${hiddenCount > 1 ? "s" : ""}).` : "Nada este día."}</p>
      ) : (
        <ul className="cal-items">
          {shown.map((it) => <ItemRow key={it.id} it={it} onEdit={canAdd ? onEdit : null} />)}
        </ul>
      )}
      {shown.length > 0 && hiddenCount > 0 && <p className="cal-empty">+{hiddenCount} oculto{hiddenCount > 1 ? "s" : ""} por los filtros.</p>}

      {lateCorpo.map((c) => (
        <div key={c.id} className="cal-banner is-warn">
          La nota “{c.subject}” se publica el {longDay(arDateKey(c.publish_at))} a las {arTime(c.publish_at)} h, pero el aviso
          de Edición Corpo sale con la revisión de cada hora, así que llega este día a las {arTime(c.when)} h.
        </div>
      ))}

      {!past && fixedRows.length > 0 && (
        <div className="cal-fixed">
          {fixedRows.map(([list, cfg]) => {
            const skipped = isSkipped(day, list);
            const scheduled = items.some((it) => it.src === list && it.kind === "scheduled");
            return (
              <div key={list} className="cal-fixed-row">
                <span className="cal-fixed-name"><AppBadge look={list} /> {cfg.label}</span>
                {scheduled ? (
                  <span className="cal-ok">✓ programada</span>
                ) : skipped ? (
                  <>
                    <span className="cal-muted">este {cfg.dayName} no mandás</span>
                    {canSkip && (
                      <button type="button" className="cal-text-btn" disabled={busy === `${day}|${list}`} onClick={() => onToggleSkip(day, list, false)}>Deshacer</button>
                    )}
                  </>
                ) : (
                  <span className="cal-fixed-actions">
                    <Link
                      href={list === "carta" ? "/administracion-general/newsletter/compose" : "/administracion-general/blog"}
                      className="adm-btn adm-btn-primary adm-btn-sm"
                    >
                      {list === "carta" ? "Programar carta" : "Programar nota"}
                    </Link>
                    {canSkip && (
                      <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" disabled={busy === `${day}|${list}`} onClick={() => onToggleSkip(day, list, true)}>
                        No mando
                      </button>
                    )}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!past && (canAdd || (canBlock && !blockedDay)) && (
        <div className="cal-panel-actions">
          {canAdd && <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={onAdd}>+ Agregar algo</button>}
          {canBlock && !blockedDay && <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={onBlock}>⛔ Bloquear este día</button>}
        </div>
      )}
    </>
  );
}

function Upcoming({ today, byDay, blockedMap, loading, onOpen }) {
  if (loading) return <p className="cal-empty">Cargando…</p>;
  const rows = [];
  for (let i = 0; i < UPCOMING_DAYS; i++) {
    const d = addDaysKey(today, i);
    const items = (byDay[d] || []).filter((it) => it.kind !== "sent");
    if (items.length || blockedMap[d]) rows.push({ d, items, blocked: blockedMap[d] });
  }
  if (!rows.length) return <p className="cal-empty">No hay nada en los próximos {UPCOMING_DAYS} días.</p>;
  return (
    <div className="cal-upcoming">
      {rows.map(({ d, items, blocked }) => (
        <button type="button" key={d} className="cal-up-day" onClick={() => onOpen(d)}>
          <div className="cal-up-date">
            <span>{longDay(d)}</span>
            <em>{relDays(diffDaysKey(today, d))}</em>
          </div>
          {blocked && <div className="cal-up-blocked">⛔ Bloqueado{blocked.reason ? ` · ${blocked.reason}` : ""}</div>}
          {items.map((it) => (
            <div key={it.id} className="cal-up-item">
              <AppBadge look={it.look} />
              <span className="cal-up-time">{chipTime(it) || "—"}</span>
              <span className="cal-up-text">{it.subject}</span>
            </div>
          ))}
        </button>
      ))}
    </div>
  );
}

const CSS = `
.cal { font-family: var(--adm-font-body); }

/* Avisos */
.cal-attn { display:flex; flex-wrap:wrap; align-items:center; gap:10px 22px; padding:10px 14px; border-radius:10px; margin-bottom:14px; font-size:13px; background:#fff8ea; border:1px solid #f0d49a; color:#6b4600; }
.cal-attn.is-ok { background:#eef8f1; border-color:#bfe3c9; color:#1f5e33; }
.cal-attn-muted { color:var(--adm-fg-muted); }
.cal-attn-group { display:flex; align-items:center; flex-wrap:wrap; gap:6px; }
.cal-attn-label { display:inline-flex; align-items:center; gap:6px; font-weight:700; margin-right:2px; }
.cal-pill { font:inherit; font-size:12px; font-weight:700; border-radius:999px; padding:2px 10px; cursor:pointer; background:#fff; }
.cal-pill.is-warn { border:1.5px dashed #d98f00; color:#8a5a00; }
.cal-pill.is-warn:hover { background:#fff0cc; }
.cal-pill.is-danger { border:1.5px solid #e2a3a3; color:#a02a2a; }
.cal-pill.is-danger:hover { background:#fde8e8; }

/* Barra */
.cal-bar { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:10px; }
.cal-month { display:flex; align-items:center; gap:6px; }
.cal-month h2 { margin:0 4px; font-size:22px; text-transform:capitalize; color:var(--adm-primary); min-width:180px; text-align:center; }
.cal-actions { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.cal-icon-btn { font:inherit; font-size:16px; line-height:1; width:32px; height:32px; border-radius:8px; border:1px solid var(--adm-border); background:#fff; color:var(--adm-fg-2,#3d1a2a); cursor:pointer; display:inline-flex; align-items:center; justify-content:center; flex:none; }
.cal-icon-btn:hover:not(:disabled) { background:#fdf3f7; border-color:var(--adm-border-mid); }
.cal-icon-btn:disabled { opacity:.5; cursor:default; }
.cal-text-btn { font:inherit; font-size:12px; font-weight:700; background:none; border:none; padding:4px 6px; color:var(--adm-primary); cursor:pointer; text-decoration:underline; text-underline-offset:2px; }
.cal-text-btn:disabled { opacity:.5; cursor:default; }

/* Filtros */
.cal-filters { display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-bottom:14px; }
.cal-filter { font:inherit; font-size:12px; display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:999px; border:1px solid var(--adm-border); background:#fff; color:var(--adm-fg-2,#3d1a2a); cursor:pointer; }
.cal-filter:hover { border-color:var(--adm-border-mid); }
.cal-filter.is-off { color:var(--adm-fg-muted); background:transparent; text-decoration:line-through; text-decoration-color:rgba(0,0,0,.25); }
.cal-filter-n { font-size:10px; font-weight:700; background:var(--adm-tinted); border-radius:999px; padding:0 6px; color:var(--adm-fg-muted); }

.cal-dot { display:inline-block; width:10px; height:10px; border-radius:3px; flex:none; border:1.5px solid transparent; box-sizing:border-box; }
.cal-dot.is-sent { background:#e6dde1; }
.cal-dot.is-planned { background:#f1ece3; border-color:#b8a98a; }
.cal-dot.is-missing { background:#fff6e5; border:1.5px dashed #d98f00; }
.cal-dot.is-blocked { background:repeating-linear-gradient(45deg,#d9d2d5,#d9d2d5 2px,#fff 2px,#fff 4px); border-color:#cfc6ca; }

/* Layout */
.cal-layout { display:grid; grid-template-columns:minmax(0,1fr) 340px; gap:18px; align-items:start; }
.cal-side { position:sticky; top:16px; }

/* Grilla */
.cal-grid { display:grid; grid-template-columns:repeat(7, minmax(0,1fr)); border:1px solid var(--adm-border); border-radius:12px; overflow:hidden; background:var(--adm-border); gap:1px; }
.cal-head { background:var(--adm-tinted); font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.06em; color:var(--adm-fg-muted); padding:8px; text-align:center; }
.cal-head.is-fixed { color:var(--adm-primary); }
.cal-day { all:unset; box-sizing:border-box; cursor:pointer; background:#fff; min-height:112px; padding:6px; display:flex; flex-direction:column; gap:3px; min-width:0; font-family:var(--adm-font-body); }
.cal-day:hover { background:#fdf7fa; }
.cal-day:focus-visible { outline:2px solid var(--adm-accent); outline-offset:-2px; }
.cal-day.is-out { background:#faf7f8; }
.cal-day.is-out > * { opacity:.55; }
.cal-day.is-past:not(.is-out) .cal-num { opacity:.5; }
.cal-day.is-missing { background:#fffaf0; box-shadow:inset 0 0 0 2px #f0c36d; }
.cal-day.is-blocked { background:repeating-linear-gradient(45deg,#f6f3f4,#f6f3f4 6px,#fff 6px,#fff 12px); }
.cal-day.is-conflict { box-shadow:inset 0 0 0 2px #e2a3a3; }
.cal-day.is-selected { box-shadow:inset 0 0 0 2px var(--adm-accent); }
.cal-day-top { display:flex; align-items:center; gap:6px; min-width:0; margin-bottom:1px; }
.cal-num { font-size:12px; font-weight:700; color:var(--adm-fg-2,#3d1a2a); flex:none; min-width:22px; height:22px; display:inline-flex; align-items:center; justify-content:center; }
.cal-day.is-today .cal-num { background:var(--adm-accent); color:#fff; border-radius:999px; opacity:1; }
.cal-block-tag { font-size:10px; font-weight:700; color:#7a6870; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; min-width:0; }

.cal-chip { display:flex; gap:4px; align-items:center; font-size:11px; font-weight:600; line-height:1.3; border-radius:6px; padding:3px 6px 3px 3px; min-width:0; box-shadow:0 1px 2px rgba(0,0,0,.08); }
.cal-chip.is-sent { box-shadow:none; font-weight:500; }
.cal-chip-badge { flex:none; min-width:16px; height:16px; padding:0 2px; box-sizing:border-box; border-radius:4px; background:rgba(255,255,255,.22); color:#fff; font-size:9px; font-weight:800; display:inline-flex; align-items:center; justify-content:center; letter-spacing:-.02em; }
.cal-chip-time { font-weight:800; flex:none; font-variant-numeric:tabular-nums; }
.cal-badge { flex:none; display:inline-flex; align-items:center; justify-content:center; min-width:16px; height:16px; padding:0 2px; box-sizing:border-box; border-radius:4px; color:#fff; font-size:9px; font-weight:800; line-height:1; border:1.5px solid transparent; letter-spacing:-.02em; }
.cal-badge.is-lg { min-width:22px; height:22px; font-size:11px; border-radius:6px; }
.cal-badge.is-off { background:transparent; }
.cal-chip-text { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cal-more { font-size:11px; font-weight:700; color:var(--adm-fg-muted); padding:0 6px; }
.cal-flag { font-size:11px; font-weight:700; margin-top:auto; }
.cal-flag.is-missing { color:#8a5a00; }
.cal-flag.is-skip { color:#9a8f94; font-weight:500; }

.cal-legend { display:flex; flex-wrap:wrap; gap:14px; font-size:11px; color:var(--adm-fg-muted); margin:10px 2px 0; }
.cal-legend span { display:inline-flex; align-items:center; gap:5px; }

/* Panel lateral */
.cal-panel { background:#fff; border:1px solid var(--adm-border); border-radius:12px; padding:16px 18px; max-height:calc(100vh - 32px); overflow:auto; }
.cal-panel-head { display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:12px; }
.cal-panel-head h3 { margin:0; font-size:16px; color:var(--adm-primary); }
.cal-panel-head h3::first-letter { text-transform:uppercase; }
.cal-panel-sub { font-size:12px; color:var(--adm-fg-muted); margin-top:2px; }
.cal-empty { font-size:13px; color:var(--adm-fg-muted); margin:0 0 10px; }
.cal-muted-p { font-size:13px; color:var(--adm-fg-muted); line-height:1.5; margin:0 0 14px; }

.cal-items { list-style:none; margin:0 0 12px; padding:0; display:flex; flex-direction:column; gap:12px; }
.cal-item { display:flex; gap:10px; align-items:flex-start; font-size:13px; }
.cal-item-body { flex:1; min-width:0; }
.cal-item-meta { font-size:12px; color:var(--adm-fg-muted); display:flex; align-items:center; flex-wrap:wrap; gap:4px; }
.cal-item-title { color:var(--adm-ink,#1a1a1a); font-weight:600; margin-top:2px; overflow-wrap:anywhere; }
.cal-item-title a { color:inherit; }
.cal-item.is-sent .cal-item-title { color:var(--adm-fg-muted); font-weight:500; }
.cal-tag { font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:.05em; margin-right:4px; }

.cal-banner { border-radius:8px; padding:9px 12px; font-size:12px; line-height:1.5; margin-bottom:12px; display:flex; justify-content:space-between; align-items:flex-start; gap:10px; }
.cal-banner.is-blocked { background:repeating-linear-gradient(45deg,#f6f3f4,#f6f3f4 6px,#fff 6px,#fff 12px); border:1px solid #ddd3d7; color:#5a4a51; font-size:13px; }
.cal-banner-sub { font-size:12px; color:var(--adm-fg-muted); margin-top:2px; }
.cal-banner.is-danger { background:#fdeeee; border:1px solid #efc2c2; color:#8a2323; }
.cal-banner.is-warn { background:#fff6e5; border:1px solid #f0c36d; color:#6b4600; display:block; }

.cal-fixed { display:flex; flex-direction:column; gap:10px; border-top:1px dashed var(--adm-border); padding-top:12px; margin-bottom:12px; }
.cal-fixed-row { display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:13px; }
.cal-fixed-name { display:inline-flex; align-items:center; gap:6px; font-weight:700; width:100%; }
.cal-fixed-actions { display:flex; gap:6px; flex-wrap:wrap; }
.cal-ok { color:#1f7a3d; font-weight:700; }
.cal-muted { color:var(--adm-fg-muted); }
.cal-panel-actions { display:flex; gap:8px; flex-wrap:wrap; border-top:1px dashed var(--adm-border); padding-top:12px; }

.cal-upcoming { display:flex; flex-direction:column; gap:4px; margin-bottom:14px; }
.cal-up-day { all:unset; box-sizing:border-box; cursor:pointer; display:block; padding:8px 10px; border-radius:8px; font-family:var(--adm-font-body); }
.cal-up-day:hover { background:#fdf3f7; }
.cal-up-day:focus-visible { outline:2px solid var(--adm-accent); }
.cal-up-date { display:flex; justify-content:space-between; gap:8px; font-size:12px; font-weight:700; color:var(--adm-primary); margin-bottom:4px; }
.cal-up-date span::first-letter { text-transform:uppercase; }
.cal-up-date em { font-style:normal; font-weight:400; color:var(--adm-fg-muted); }
.cal-up-blocked { font-size:12px; color:#7a6870; margin-bottom:2px; }
.cal-up-item { display:flex; align-items:center; gap:7px; font-size:12px; color:var(--adm-fg-2,#3d1a2a); padding:1px 0; min-width:0; }
.cal-up-time { font-variant-numeric:tabular-nums; color:var(--adm-fg-muted); width:36px; flex:none; }
.cal-up-text { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }

/* Formularios */
.cal-form .adm-input, .cal-form .adm-select, .cal-form .adm-textarea { font-size:13px; padding:8px 11px; }
.cal-field { display:flex; flex-direction:column; gap:5px; margin-bottom:12px; min-width:0; }
.cal-field-label { font-size:10px; font-weight:700; letter-spacing:.12em; text-transform:uppercase; color:var(--adm-fg-muted); margin-bottom:6px; }
.cal-field .cal-field-label { margin-bottom:0; }
.cal-hint { text-transform:none; letter-spacing:0; font-weight:400; }
.cal-form-row { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.cal-form-actions { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
.cal-cats { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:14px; }
.cal-cat { font:inherit; font-size:12px; font-weight:700; background:#fff; border:1.5px solid; border-radius:999px; padding:4px 11px; cursor:pointer; }
.cal-cat:not(.is-on):hover { background:#faf7f8; }
.cal-details { margin:4px 0 0; display:flex; flex-direction:column; gap:2px; font-size:12px; color:var(--adm-fg-muted); }
.cal-details div { display:flex; gap:4px; min-width:0; }
.cal-details dt { font-weight:700; flex:none; }
.cal-details dt::after { content:":"; }
.cal-details dd { margin:0; white-space:pre-wrap; overflow-wrap:anywhere; }
.cal-details a { color:inherit; }

.cal-side-section { border-top:1px dashed var(--adm-border); padding-top:12px; margin-top:4px; font-size:12px; color:var(--adm-fg-muted); }
.cal-side-section summary { cursor:pointer; font-weight:700; color:var(--adm-fg-2,#3d1a2a); }
.cal-side-section p { line-height:1.6; margin:8px 0 0; }

@media (max-width: 1000px) {
  .cal-layout { grid-template-columns:minmax(0,1fr); }
  .cal-side { position:static; }
  .cal-panel { max-height:none; }
}
@media (max-width: 720px) {
  .cal-day { min-height:60px; padding:4px; }
  .cal-head { padding:6px 2px; font-size:10px; letter-spacing:0; }
  .cal-chip { padding:0; height:7px; border-radius:3px; box-shadow:none !important; background:var(--chip) !important; }
  .cal-chip.is-sent { opacity:.35; }
  .cal-chip-time, .cal-chip-text, .cal-chip-badge, .cal-block-tag { display:none; }
  .cal-more { font-size:10px; padding:0; }
  .cal-flag { font-size:0; }
  .cal-flag.is-missing::before { content:"!"; font-size:12px; }
  .cal-flag.is-skip::before { content:"–"; font-size:12px; }
  .cal-month h2 { font-size:18px; min-width:0; }
  .cal-filters { flex-wrap:nowrap; overflow-x:auto; padding-bottom:4px; scrollbar-width:none; }
  .cal-filter { flex:none; }
}
`;
