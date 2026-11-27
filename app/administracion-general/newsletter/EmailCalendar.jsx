"use client";
// Calendario de envíos: muestra en un mes lo programado y lo ya enviado de
// La carta del domingo (broadcasts de Resend) y de Edición Corpo (avisos de
// notas del blog), más las publicaciones programadas en la página de Facebook
// (Meta Business Suite). Marca los domingos sin carta y los martes sin corpo,
// salvo los días que Milo marcó como "no mando".
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  arDateKey, arTime, addDaysKey, weekStartKey, weekdayOfKey, diffDaysKey,
} from "@/lib/marketing/content/dates";

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
// Cuántas semanas hacia adelante se revisan para avisar de días sin envío.
const LOOKAHEAD_WEEKS = 8;

// Los dos envíos fijos y el día de la semana en que salen (0 = domingo)
const LISTS = {
  carta: { label: "La carta del domingo", short: "Carta", weekday: 0, dayName: "domingo", dayPlural: "domingos" },
  corpo: { label: "Edición Corpo", short: "Corpo", weekday: 2, dayName: "martes", dayPlural: "martes" },
};
const SOURCE_LABEL = { carta: "Carta", corpo: "Corpo", social: "Redes" };

/** Fecha que importa de cada broadcast: cuándo sale o cuándo salió. */
function broadcastWhen(b) {
  if (b.status === "scheduled") return b.scheduled_at;
  if (b.status === "sent") return b.sent_at || b.scheduled_at || b.created_at;
  if (b.status === "queued" || b.status === "sending") return b.scheduled_at || b.created_at;
  return null; // borradores: no tienen día
}

/** Primera línea del texto de una publicación, para mostrarla corta. */
function postTitle(p) {
  const line = (p.message || "").split("\n").map((l) => l.trim()).find(Boolean);
  return line || "(publicación sin texto)";
}

function longDay(key) {
  const [, m, d] = key.split("-").map(Number);
  const wd = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"][weekdayOfKey(key)];
  return `${wd} ${d} de ${MONTHS[m - 1]}`;
}

function shortDay(key) {
  return `${Number(key.slice(8))} ${MONTHS[Number(key.slice(5, 7)) - 1].slice(0, 3)}`;
}

function relDays(n) {
  if (n === 0) return "hoy";
  if (n === 1) return "mañana";
  return `en ${n} días`;
}

/** Próximas fechas (desde hoy) que caen en ese día de la semana. */
function nextWeekdays(today, weekday, count) {
  let k = addDaysKey(today, (weekday - weekdayOfKey(today) + 7) % 7);
  const out = [];
  for (let i = 0; i < count; i++, k = addDaysKey(k, 7)) out.push(k);
  return out;
}

function ItemSubject({ e }) {
  if (e.list === "social" && e.permalink) {
    return <a href={e.permalink} target="_blank" rel="noopener noreferrer">{e.subject}</a>;
  }
  return <>{e.subject || "(sin asunto)"}</>;
}

export default function EmailCalendar({
  broadcasts, corpo = [], socialPosts = [], skips = [], skipsAvailable = true, loading, onReload, onToggleSkip,
}) {
  const today = arDateKey();
  const [month, setMonth] = useState(today.slice(0, 7)); // "YYYY-MM"
  const [selected, setSelected] = useState(null); // día abierto en el panel
  const [busy, setBusy] = useState(null); // "día|lista" mientras se guarda

  const skipSet = useMemo(() => new Set(skips.map((s) => `${s.day}|${s.list}`)), [skips]);
  const isSkipped = (day, list) => skipSet.has(`${day}|${list}`);

  // Todo agrupado por día ("YYYY-MM-DD" en hora de Argentina).
  // list: carta | corpo | social · kind: scheduled | sent | social
  const byDay = useMemo(() => {
    const map = {};
    const add = (e) => {
      const key = e.when && arDateKey(e.when);
      if (key) (map[key] ||= []).push(e);
    };
    for (const b of broadcasts || []) {
      add({ ...b, list: "carta", when: broadcastWhen(b), kind: b.status === "scheduled" ? "scheduled" : "sent" });
    }
    for (const c of corpo) add({ ...c, list: "corpo", kind: c.status === "scheduled" ? "scheduled" : "sent" });
    for (const p of socialPosts || []) add({ ...p, id: `fb-${p.id}`, list: "social", subject: postTitle(p), kind: "social" });
    for (const k in map) map[k].sort((a, c) => (a.when || "").localeCompare(c.when || ""));
    return map;
  }, [broadcasts, corpo, socialPosts]);

  const hasScheduled = (day, list) => (byDay[day] || []).some((e) => e.list === list && e.kind === "scheduled");

  // Un día "falta" si es el día fijo de esa lista, no pasó, no hay nada
  // programado y no está marcado como "no mando".
  const isMissing = (day, list) =>
    !loading && day >= today && weekdayOfKey(day) === LISTS[list].weekday
    && !hasScheduled(day, list) && !isSkipped(day, list);

  const missing = Object.fromEntries(
    Object.keys(LISTS).map((list) => [
      list,
      nextWeekdays(today, LISTS[list].weekday, LOOKAHEAD_WEEKS).filter((d) => isMissing(d, list)),
    ])
  );

  // Grilla del mes: del lunes de la semana del día 1 al domingo de la del último día.
  const days = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    const end = addDaysKey(weekStartKey(last), 6);
    const out = [];
    for (let k = weekStartKey(`${month}-01`); k <= end; k = addDaysKey(k, 1)) out.push(k);
    return out;
  }, [month]);

  const upcoming = useMemo(
    () => Object.entries(byDay)
      .filter(([k]) => k >= today)
      .flatMap(([k, list]) => list.filter((e) => e.kind !== "sent").map((e) => ({ ...e, key: k })))
      .sort((a, b) => (a.when || "").localeCompare(b.when || "")),
    [byDay, today]
  );

  function shiftMonth(delta) {
    const [y, m] = month.split("-").map(Number);
    setMonth(new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7));
  }

  function goTo(day) {
    setMonth(day.slice(0, 7));
    setSelected(day);
  }

  async function toggleSkip(day, list, skip) {
    if (!onToggleSkip) return;
    setBusy(`${day}|${list}`);
    try { await onToggleSkip(day, list, skip); } finally { setBusy(null); }
  }

  const canSkip = Boolean(onToggleSkip) && skipsAvailable;
  const [y, m] = month.split("-").map(Number);
  const monthLabel = `${MONTHS[m - 1]} ${y}`;

  return (
    <div className="nl-cal">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* Resumen: lo que falta cubrir de cada envío fijo */}
      <div className="nl-cal-summary">
        {Object.entries(LISTS).map(([list, cfg]) => {
          const miss = missing[list];
          return (
            <div key={list} className={`nl-cal-alert ${loading ? "" : miss.length ? "is-warn" : "is-ok"}`}>
              <div className="nl-cal-alert-title">
                <i className={`nl-dot is-${list}`} /> {cfg.label}
                <span className="nl-cal-alert-when">· sale los {cfg.dayPlural}</span>
              </div>
              {loading ? (
                <span>Cargando envíos…</span>
              ) : miss.length === 0 ? (
                <span>✓ Todo cubierto en las próximas {LOOKAHEAD_WEEKS} semanas.</span>
              ) : (
                <>
                  <strong>
                    {miss.length === 1 ? `1 ${cfg.dayName}` : `${miss.length} ${cfg.dayPlural}`} sin {cfg.short.toLowerCase()}
                  </strong>{" "}
                  <span className="nl-cal-alert-sub">en las próximas {LOOKAHEAD_WEEKS} semanas:</span>
                  <div className="nl-cal-missing">
                    {miss.map((d) => (
                      <span key={d} className="nl-cal-missing-pill">
                        <button type="button" onClick={() => goTo(d)} title="Ver ese día">{shortDay(d)}</button>
                        {canSkip && (
                          <button
                            type="button"
                            className="nl-cal-skip-btn"
                            disabled={busy === `${d}|${list}`}
                            onClick={() => toggleSkip(d, list, true)}
                            title={`Marcar que el ${longDay(d)} no mandás ${cfg.short.toLowerCase()}`}
                          >
                            no mando
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {!skipsAvailable && (
        <div className="adm-alert adm-alert-error" style={{ marginBottom: 16 }}>
          Para marcar días como “no mando” falta crear la tabla <code>newsletter_skip_days</code> en Supabase.
        </div>
      )}

      {/* Navegación del mes */}
      <div className="nl-cal-nav">
        <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={() => shiftMonth(-1)} aria-label="Mes anterior">‹</button>
        <h2 className="nl-cal-title">{monthLabel}</h2>
        <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={() => shiftMonth(1)} aria-label="Mes siguiente">›</button>
        {month !== today.slice(0, 7) && (
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={() => setMonth(today.slice(0, 7))}>Hoy</button>
        )}
        <div style={{ flex: 1 }} />
        <div className="nl-cal-legend">
          <span><i className="nl-dot is-carta" /> Carta</span>
          <span><i className="nl-dot is-corpo" /> Corpo</span>
          <span><i className="nl-dot is-social" /> Redes (Meta)</span>
          <span><i className="nl-dot is-sent" /> Ya salió</span>
          <span><i className="nl-dot is-missing" /> Falta</span>
          <span><i className="nl-dot is-skip" /> No mando</span>
        </div>
        {onReload && (
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={onReload} disabled={loading} title="Volver a cargar">↻</button>
        )}
      </div>

      {/* Grilla */}
      <div className="nl-cal-grid" aria-label={`Envíos de ${monthLabel}`}>
        {WEEKDAYS.map((w, i) => (
          <div key={w} className={`nl-cal-head${i === 6 || i === 1 ? " is-fixed" : ""}`}>{w}</div>
        ))}
        {days.map((k) => {
          const list = byDay[k] || [];
          const missCarta = isMissing(k, "carta");
          const missCorpo = isMissing(k, "corpo");
          const skipped = Object.keys(LISTS).filter((l) => isSkipped(k, l));
          const cls = [
            "nl-cal-day",
            k.slice(0, 7) === month ? "" : "is-out",
            k < today ? "is-past" : "",
            k === today ? "is-today" : "",
            missCarta || missCorpo ? "is-missing" : "",
            skipped.length && !missCarta && !missCorpo ? "is-skip" : "",
            list.length ? "has-items" : "",
            selected === k ? "is-selected" : "",
          ].filter(Boolean).join(" ");
          return (
            <button
              type="button"
              key={k}
              className={cls}
              onClick={() => setSelected(selected === k ? null : k)}
              aria-pressed={selected === k}
              aria-label={`${longDay(k)}${list.length ? `, ${list.length} programado(s)` : ""}${missCarta ? ", falta carta" : ""}${missCorpo ? ", falta corpo" : ""}`}
            >
              <span className="nl-cal-num">{Number(k.slice(8))}</span>
              {list.map((e) => (
                <span
                  key={e.id}
                  className={`nl-cal-chip is-${e.list} is-${e.kind}`}
                  title={`${SOURCE_LABEL[e.list]}: ${e.subject || "(sin asunto)"} · ${e.kind === "sent" ? "salió" : "sale"} ${arTime(e.when) || ""} h`}
                >
                  <span className="nl-cal-chip-time">{arTime(e.when)}</span>
                  <span className="nl-cal-chip-text">{e.subject || "(sin asunto)"}</span>
                </span>
              ))}
              {missCarta && <span className="nl-cal-flag is-missing">Falta carta</span>}
              {missCorpo && <span className="nl-cal-flag is-missing">Falta corpo</span>}
              {skipped.map((l) => (
                <span key={l} className="nl-cal-flag is-skip">Sin {LISTS[l].short.toLowerCase()}</span>
              ))}
            </button>
          );
        })}
      </div>

      {selected && (
        <DayPanel
          day={selected}
          today={today}
          items={byDay[selected] || []}
          lateCorpo={corpo.filter((c) => c.status === "scheduled" && c.publish_at
            && arDateKey(c.publish_at) === selected && arDateKey(c.when) !== selected)}
          isSkipped={isSkipped}
          busy={busy}
          canSkip={canSkip}
          onToggleSkip={toggleSkip}
          onClose={() => setSelected(null)}
        />
      )}

      {/* Lista de lo que ya está programado */}
      <div className="nl-cal-upcoming">
        <div className="adm-label" style={{ marginBottom: 8 }}>Ya programados</div>
        {loading ? (
          <div className="nl-cal-empty">Cargando…</div>
        ) : upcoming.length === 0 ? (
          <div className="nl-cal-empty">No hay nada programado todavía.</div>
        ) : (
          <ul>
            {upcoming.map((e) => (
              <li key={e.id}>
                <span className={`nl-dot is-${e.list}`} />
                <div>
                  <div className="nl-cal-up-date">
                    {longDay(e.key)} · {arTime(e.when)} h
                    <em> ({relDays(diffDaysKey(today, e.key))})</em>
                  </div>
                  <div className="nl-cal-up-subject">
                    <span className={`nl-cal-up-tag is-${e.list}`}>{SOURCE_LABEL[e.list]}</span>
                    <ItemSubject e={e} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="nl-cal-note">
        Carta: envíos a toda la lista desde “Escribir email” (los mails a una etiqueta o a personas sueltas no aparecen).
        Corpo: sale sola cuando se publica una nota del blog; un proceso automático revisa cada hora (al minuto 1),
        así que el mail llega como mucho una hora después de la hora de la nota.
        Redes: lo programado en tu página de Facebook; cuando se publica deja de aparecer.
      </p>
    </div>
  );
}

function DayPanel({ day, today, items, lateCorpo = [], isSkipped, busy, canSkip, onToggleSkip, onClose }) {
  const past = day < today;
  const wd = weekdayOfKey(day);
  const rows = Object.entries(LISTS).filter(([list, cfg]) => wd === cfg.weekday || isSkipped(day, list));

  return (
    <div className="nl-cal-panel">
      <div className="nl-cal-panel-head">
        <strong>{longDay(day)}</strong>
        <button type="button" className="nl-cal-panel-close" onClick={onClose} aria-label="Cerrar">✕</button>
      </div>

      {items.length === 0 ? (
        <div className="nl-cal-empty" style={{ marginBottom: rows.length && !past ? 10 : 0 }}>No hay nada programado este día.</div>
      ) : (
        <ul className="nl-cal-panel-list">
          {items.map((e) => (
            <li key={e.id}>
              <span className={`nl-dot is-${e.kind === "sent" ? "sent" : e.list}`} />
              <div>
                <div className="nl-cal-up-date">
                  {SOURCE_LABEL[e.list]} · {e.kind === "sent" ? "salió" : "sale"} {arTime(e.when)} h
                  {e.list === "corpo" && e.kind === "scheduled" && e.publish_at && arDateKey(e.publish_at) !== day && (
                    <em> (la nota se publica el {longDay(arDateKey(e.publish_at))} a las {arTime(e.publish_at)} h)</em>
                  )}
                  {e.recipients ? <em> · a {e.recipients} personas</em> : null}
                </div>
                <div className="nl-cal-up-subject"><ItemSubject e={e} /></div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {lateCorpo.map((c) => (
        <div key={c.id} className="nl-cal-late">
          ⚠ La nota “{c.subject}” se publica este día a las {arTime(c.publish_at)} h, pero el aviso de Edición Corpo sale
          con la revisión de cada hora, así que llega el {longDay(arDateKey(c.when))} a las {arTime(c.when)} h.
          Para que salga este día, programala un poco más temprano.
        </div>
      ))}

      {!past && rows.length > 0 && (
        <div className="nl-cal-panel-actions">
          {rows.map(([list, cfg]) => {
            const skipped = isSkipped(day, list);
            const scheduled = items.some((e) => e.list === list && e.kind === "scheduled");
            return (
              <div key={list} className="nl-cal-panel-row">
                <span><i className={`nl-dot is-${list}`} /> {cfg.label}:</span>
                {scheduled ? (
                  <span className="nl-cal-ok">✓ programada</span>
                ) : skipped ? (
                  <>
                    <span className="nl-cal-muted">este {cfg.dayName} no mandás</span>
                    {canSkip && (
                      <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" disabled={busy === `${day}|${list}`} onClick={() => onToggleSkip(day, list, false)}>
                        Deshacer
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <span className="nl-cal-warn">falta</span>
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
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const CSS = `
.nl-cal { font-family: var(--adm-font-body); --carta:#8b1a4a; --corpo:#4f3d8f; --social:#3b6fd8; }
.nl-cal-summary { display:grid; grid-template-columns:repeat(auto-fit, minmax(280px,1fr)); gap:12px; margin-bottom:16px; }
.nl-cal-alert { border-radius:10px; padding:12px 16px; font-size:13px; line-height:1.5; border:1px solid var(--adm-border); background:#fff; }
.nl-cal-alert.is-warn { background:#fff6e5; border-color:#f0c36d; color:#6b4600; }
.nl-cal-alert.is-ok { background:#eaf7ee; border-color:#9fd5ae; color:#1f5e33; }
.nl-cal-alert-title { font-weight:700; color:var(--adm-ink, #1a1a1a); margin-bottom:4px; display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
.nl-cal-alert-when { font-weight:400; color:var(--adm-fg-muted); }
.nl-cal-alert-sub { opacity:.85; }
.nl-cal-missing { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }
.nl-cal-missing-pill { display:inline-flex; align-items:center; background:#fff; border:1.5px dashed #d98f00; border-radius:999px; overflow:hidden; }
.nl-cal-missing-pill button { font:inherit; font-size:12px; font-weight:700; background:none; border:none; color:#8a5a00; padding:2px 10px; cursor:pointer; }
.nl-cal-missing-pill button:hover { background:#fff0cc; }
.nl-cal-missing-pill .nl-cal-skip-btn { font-weight:500; border-left:1px dashed #d98f00; color:#a07a3a; padding:2px 8px; }

.nl-cal-nav { display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px; }
.nl-cal-title { margin:0 6px; font-size:20px; text-transform:capitalize; color:var(--adm-primary); min-width:170px; text-align:center; }
.nl-cal-legend { display:flex; gap:12px; font-size:12px; color:var(--adm-fg-muted); flex-wrap:wrap; }
.nl-cal-legend span { display:inline-flex; align-items:center; gap:5px; }

.nl-dot { display:inline-block; width:10px; height:10px; border-radius:3px; flex:none; }
.nl-dot.is-carta { background:var(--carta); }
.nl-dot.is-corpo { background:var(--corpo); }
.nl-dot.is-social { background:var(--social); }
.nl-dot.is-sent { background:#d6c8ce; }
.nl-dot.is-missing { background:#fff6e5; border:1.5px dashed #d98f00; }
.nl-dot.is-skip { background:repeating-linear-gradient(45deg,#e6e1e3,#e6e1e3 2px,#fff 2px,#fff 4px); border:1px solid #cfc6ca; }

.nl-cal-grid { display:grid; grid-template-columns:repeat(7, minmax(0,1fr)); border:1px solid var(--adm-border); border-radius:12px; overflow:hidden; background:var(--adm-border); gap:1px; }
.nl-cal-head { background:var(--adm-tinted); font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.06em; color:var(--adm-fg-muted); padding:8px; text-align:center; }
.nl-cal-head.is-fixed { color:var(--adm-primary); }
.nl-cal-day { all:unset; box-sizing:border-box; cursor:pointer; background:#fff; min-height:96px; padding:6px; display:flex; flex-direction:column; gap:4px; min-width:0; font-family:var(--adm-font-body); }
.nl-cal-day:hover { background:#fdf7fa; }
.nl-cal-day:focus-visible { outline:2px solid var(--adm-accent); outline-offset:-2px; }
.nl-cal-day.is-out { background:#faf7f8; }
.nl-cal-day.is-out .nl-cal-num { opacity:.4; }
.nl-cal-day.is-past:not(.has-items) .nl-cal-num { opacity:.45; }
.nl-cal-day.is-missing { background:#fff6e5; box-shadow:inset 0 0 0 2px #f0c36d; }
.nl-cal-day.is-skip { background:repeating-linear-gradient(45deg,#f7f4f5,#f7f4f5 6px,#fff 6px,#fff 12px); }
.nl-cal-day.is-selected { box-shadow:inset 0 0 0 2px var(--adm-accent); }
.nl-cal-num { font-size:12px; font-weight:700; color:var(--adm-fg-2, #3d1a2a); }
.nl-cal-day.is-today .nl-cal-num { background:var(--adm-accent); color:#fff; border-radius:999px; width:22px; height:22px; display:flex; align-items:center; justify-content:center; }

.nl-cal-chip { display:flex; gap:4px; align-items:baseline; font-size:11px; line-height:1.3; border-radius:6px; padding:3px 6px; min-width:0; }
.nl-cal-chip.is-scheduled.is-carta { background:var(--carta); color:#fff; }
.nl-cal-chip.is-scheduled.is-corpo { background:var(--corpo); color:#fff; }
.nl-cal-chip.is-sent { background:#f3edf0; color:#7a6870; }
.nl-cal-chip.is-sent.is-carta { box-shadow:inset 3px 0 0 var(--carta); }
.nl-cal-chip.is-sent.is-corpo { box-shadow:inset 3px 0 0 var(--corpo); }
.nl-cal-chip.is-social { background:#e6eefc; color:#1f4590; box-shadow:inset 3px 0 0 var(--social); }
.nl-cal-chip-time { font-weight:700; flex:none; opacity:.85; }
.nl-cal-chip-text { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.nl-cal-flag { font-size:11px; font-weight:700; }
.nl-cal-flag.is-missing { color:#8a5a00; }
.nl-cal-flag.is-skip { color:#9a8f94; font-weight:500; }

.nl-cal-panel { margin-top:14px; background:#fff; border:1.5px solid var(--adm-accent); border-radius:12px; padding:14px 18px; }
.nl-cal-panel-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; font-size:15px; color:var(--adm-primary); }
.nl-cal-panel-head strong::first-letter { text-transform:uppercase; }
.nl-cal-panel-close { background:none; border:none; cursor:pointer; font-size:14px; color:var(--adm-fg-muted); }
.nl-cal-panel-list { list-style:none; margin:0 0 10px; padding:0; display:flex; flex-direction:column; gap:8px; }
.nl-cal-panel-list li { display:flex; gap:10px; align-items:flex-start; font-size:13px; }
.nl-cal-panel-list li .nl-dot { margin-top:4px; }
.nl-cal-panel-actions { display:flex; flex-direction:column; gap:8px; border-top:1px dashed var(--adm-border); padding-top:10px; }
.nl-cal-panel-row { display:flex; align-items:center; gap:10px; flex-wrap:wrap; font-size:13px; }
.nl-cal-panel-row > span:first-child { display:inline-flex; align-items:center; gap:6px; font-weight:700; }
.nl-cal-late { background:#fff6e5; border:1px solid #f0c36d; color:#6b4600; border-radius:8px; padding:8px 12px; font-size:12px; line-height:1.5; margin-bottom:10px; }
.nl-cal-ok { color:#1f7a3d; font-weight:700; }
.nl-cal-warn { color:#8a5a00; font-weight:700; }
.nl-cal-muted { color:var(--adm-fg-muted); }

.nl-cal-upcoming { margin-top:20px; background:#fff; border:1px solid var(--adm-border); border-radius:12px; padding:14px 18px; }
.nl-cal-upcoming ul { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:8px; }
.nl-cal-upcoming li { display:flex; align-items:flex-start; gap:10px; font-size:13px; }
.nl-cal-upcoming li .nl-dot { margin-top:4px; }
.nl-cal-up-date { font-weight:700; color:var(--adm-primary); }
.nl-cal-up-date em { font-weight:400; color:var(--adm-fg-muted); font-style:normal; }
.nl-cal-up-subject { color:var(--adm-fg-2, #3d1a2a); }
.nl-cal-up-subject a { color:inherit; }
.nl-cal-up-tag { display:inline-block; font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:.05em; border-radius:4px; padding:1px 5px; margin-right:6px; }
.nl-cal-up-tag.is-carta { background:#f6e3ec; color:var(--carta); }
.nl-cal-up-tag.is-corpo { background:#e9e5f5; color:var(--corpo); }
.nl-cal-up-tag.is-social { background:#e6eefc; color:#1f4590; }
.nl-cal-empty { font-size:13px; color:var(--adm-fg-muted); }
.nl-cal-note { font-size:11px; color:var(--adm-fg-muted); margin:12px 2px 0; line-height:1.6; }

@media (max-width: 720px) {
  .nl-cal-day { min-height:58px; padding:4px; }
  .nl-cal-head { padding:6px 2px; font-size:10px; letter-spacing:0; }
  .nl-cal-chip { padding:0; height:6px; border-radius:3px; box-shadow:none !important; }
  .nl-cal-chip.is-sent.is-carta { background:#dcb8c8; }
  .nl-cal-chip.is-sent.is-corpo { background:#c6bfe0; }
  .nl-cal-chip.is-social { background:var(--social); }
  .nl-cal-chip-time, .nl-cal-chip-text { display:none; }
  .nl-cal-flag { font-size:0; }
  .nl-cal-flag.is-missing::before { content:"!"; font-size:12px; }
  .nl-cal-flag.is-skip::before { content:"–"; font-size:12px; }
  .nl-cal-title { font-size:17px; min-width:0; }
  .nl-cal-legend { width:100%; order:9; }
}
`;
