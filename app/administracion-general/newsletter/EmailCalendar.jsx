"use client";
// Calendario de envíos: muestra en un mes los emails programados y los ya
// enviados (broadcasts de Resend) y marca los domingos que todavía no tienen
// carta, para ver de un vistazo qué días faltan cubrir. También suma las
// publicaciones programadas en la página de Facebook (Meta Business Suite).
import { useMemo, useState } from "react";
import {
  arDateKey, arTime, addDaysKey, weekStartKey, weekdayOfKey, diffDaysKey,
} from "@/lib/marketing/content/dates";

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
// Cuántas semanas hacia adelante se revisan para avisar de domingos sin carta.
const LOOKAHEAD_WEEKS = 8;

/** Fecha que importa de cada broadcast: cuándo sale o cuándo salió. */
function broadcastWhen(b) {
  if (b.status === "scheduled") return b.scheduled_at;
  if (b.status === "sent") return b.sent_at || b.scheduled_at || b.created_at;
  if (b.status === "queued" || b.status === "sending") return b.scheduled_at || b.created_at;
  return null; // borradores: no tienen día
}

function kindOf(status) {
  return status === "scheduled" ? "scheduled" : "sent";
}

function longDay(key) {
  const [, m, d] = key.split("-").map(Number);
  const wd = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"][weekdayOfKey(key)];
  return `${wd} ${d} de ${MONTHS[m - 1]}`;
}

function relDays(n) {
  if (n === 0) return "hoy";
  if (n === 1) return "mañana";
  return `en ${n} días`;
}

/** Primera línea del texto de una publicación, para mostrarla corta. */
function postTitle(p) {
  const line = (p.message || "").split("\n").map((l) => l.trim()).find(Boolean);
  return line || "(publicación sin texto)";
}

export default function EmailCalendar({ broadcasts, socialPosts = [], loading, onReload }) {
  const today = arDateKey();
  const [month, setMonth] = useState(today.slice(0, 7)); // "YYYY-MM"

  // Emails agrupados por día ("YYYY-MM-DD" en hora de Argentina)
  const byDay = useMemo(() => {
    const map = {};
    for (const b of broadcasts || []) {
      const when = broadcastWhen(b);
      const key = when && arDateKey(when);
      if (!key) continue;
      (map[key] ||= []).push({ ...b, when, kind: kindOf(b.status) });
    }
    for (const p of socialPosts || []) {
      const key = p.when && arDateKey(p.when);
      if (!key) continue;
      (map[key] ||= []).push({ ...p, id: `fb-${p.id}`, subject: postTitle(p), kind: "social" });
    }
    for (const k in map) map[k].sort((a, c) => (a.when || "").localeCompare(c.when || ""));
    return map;
  }, [broadcasts, socialPosts]);

  // Grilla del mes: arranca el lunes de la semana del día 1 y termina el domingo
  // de la semana del último día.
  const days = useMemo(() => {
    const first = `${month}-01`;
    const [y, m] = month.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    const start = weekStartKey(first);
    const end = addDaysKey(weekStartKey(last), 6);
    const out = [];
    for (let k = start; k <= end; k = addDaysKey(k, 1)) out.push(k);
    return out;
  }, [month]);

  // Próximos domingos sin nada programado
  const missingSundays = useMemo(() => {
    const wd = weekdayOfKey(today);
    let sunday = addDaysKey(today, wd === 0 ? 0 : 7 - wd);
    const out = [];
    for (let i = 0; i < LOOKAHEAD_WEEKS; i++, sunday = addDaysKey(sunday, 7)) {
      if (!byDay[sunday]?.some((e) => e.kind === "scheduled")) out.push(sunday);
    }
    return out;
  }, [byDay, today]);

  const upcoming = useMemo(
    () => Object.entries(byDay)
      .filter(([k]) => k >= today)
      .flatMap(([k, list]) => list.filter((e) => e.kind === "scheduled" || e.kind === "social").map((e) => ({ ...e, key: k })))
      .sort((a, b) => (a.when || "").localeCompare(b.when || "")),
    [byDay, today]
  );

  function shiftMonth(delta) {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonth(d.toISOString().slice(0, 7));
  }

  const [y, m] = month.split("-").map(Number);
  const monthLabel = `${MONTHS[m - 1]} ${y}`;

  return (
    <div className="nl-cal">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* Resumen arriba: lo que falta cubrir */}
      <div className="nl-cal-summary">
        <div className={`nl-cal-alert ${missingSundays.length ? "is-warn" : "is-ok"}`}>
          {loading ? (
            <span>Cargando envíos…</span>
          ) : missingSundays.length === 0 ? (
            <span>✓ Tenés carta programada para los próximos {LOOKAHEAD_WEEKS} domingos.</span>
          ) : (
            <>
              <strong>
                {missingSundays.length === 1
                  ? "1 domingo sin carta"
                  : `${missingSundays.length} domingos sin carta`}
              </strong>{" "}
              <span className="nl-cal-alert-sub">en las próximas {LOOKAHEAD_WEEKS} semanas:</span>
              <div className="nl-cal-missing">
                {missingSundays.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className="nl-cal-missing-pill"
                    onClick={() => setMonth(k.slice(0, 7))}
                    title="Ver en el calendario"
                  >
                    {Number(k.slice(8))} {MONTHS[Number(k.slice(5, 7)) - 1].slice(0, 3)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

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
          <span><i className="nl-dot is-scheduled" /> Email programado</span>
          <span><i className="nl-dot is-social" /> Redes (Meta)</span>
          <span><i className="nl-dot is-sent" /> Enviado</span>
          <span><i className="nl-dot is-missing" /> Domingo sin carta</span>
        </div>
        {onReload && (
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={onReload} disabled={loading} title="Volver a cargar desde Resend y Meta">
            ↻
          </button>
        )}
      </div>

      {/* Grilla */}
      <div className="nl-cal-grid" role="grid" aria-label={`Envíos de ${monthLabel}`}>
        {WEEKDAYS.map((w, i) => (
          <div key={w} className={`nl-cal-head${i === 6 ? " is-sunday" : ""}`}>{w}</div>
        ))}
        {days.map((k) => {
          const list = byDay[k] || [];
          const inMonth = k.slice(0, 7) === month;
          const isSunday = weekdayOfKey(k) === 0;
          const past = k < today;
          const hasScheduled = list.some((e) => e.kind === "scheduled");
          const missing = isSunday && !past && !hasScheduled && !loading;
          const cls = [
            "nl-cal-day",
            inMonth ? "" : "is-out",
            past ? "is-past" : "",
            k === today ? "is-today" : "",
            isSunday ? "is-sunday" : "",
            missing ? "is-missing" : "",
            list.length ? "has-items" : "",
          ].filter(Boolean).join(" ");
          return (
            <div key={k} className={cls} role="gridcell" aria-label={`${longDay(k)}${list.length ? `, ${list.length} programado(s)` : ""}${missing ? ", falta carta" : ""}`}>
              <div className="nl-cal-num">{Number(k.slice(8))}</div>
              {list.map((e) => (
                <div
                  key={e.id}
                  className={`nl-cal-chip is-${e.kind}`}
                  title={`${e.kind === "social" ? "Redes · " : ""}${e.subject || "(sin asunto)"} · ${e.kind === "sent" ? "salió" : "sale"} ${arTime(e.when) || ""} h`}
                >
                  <span className="nl-cal-chip-time">{arTime(e.when)}</span>
                  <span className="nl-cal-chip-text">{e.subject || "(sin asunto)"}</span>
                </div>
              ))}
              {missing && <div className="nl-cal-missing-tag">Falta carta</div>}
            </div>
          );
        })}
      </div>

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
                <span className={`nl-dot is-${e.kind}`} />
                <div>
                  <div className="nl-cal-up-date">
                    {longDay(e.key)} · {arTime(e.when)} h
                    <em> ({relDays(diffDaysKey(today, e.key))})</em>
                  </div>
                  <div className="nl-cal-up-subject">
                    {e.kind === "social" && <span className="nl-cal-up-tag">Redes</span>}
                    {e.kind === "social" && e.permalink ? (
                      <a href={e.permalink} target="_blank" rel="noopener noreferrer">{e.subject}</a>
                    ) : (
                      e.subject || "(sin asunto)"
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="nl-cal-note">
        Muestra los envíos a toda La carta del domingo. Los mails programados a una etiqueta o a personas sueltas no aparecen acá.
        Las publicaciones de redes salen de lo programado en tu página de Facebook; cuando se publican dejan de aparecer.
      </p>
    </div>
  );
}

const CSS = `
.nl-cal { font-family: var(--adm-font-body); }
.nl-cal-summary { display:flex; gap:12px; align-items:flex-start; justify-content:space-between; flex-wrap:wrap; margin-bottom:16px; }
.nl-cal-alert { flex:1 1 320px; border-radius:10px; padding:12px 16px; font-size:13px; line-height:1.5; border:1px solid var(--adm-border); }
.nl-cal-alert.is-warn { background:#fff6e5; border-color:#f0c36d; color:#6b4600; }
.nl-cal-alert.is-ok { background:#eaf7ee; border-color:#9fd5ae; color:#1f5e33; }
.nl-cal-alert-sub { opacity:.85; }
.nl-cal-missing { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }
.nl-cal-missing-pill { font:inherit; font-size:12px; font-weight:700; background:#fff; border:1.5px dashed #d98f00; color:#8a5a00; border-radius:999px; padding:2px 10px; cursor:pointer; }
.nl-cal-missing-pill:hover { background:#fff0cc; }

.nl-cal-nav { display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px; }
.nl-cal-title { margin:0 6px; font-size:20px; text-transform:capitalize; color:var(--adm-primary); min-width:170px; text-align:center; }
.nl-cal-legend { display:flex; gap:14px; font-size:12px; color:var(--adm-fg-muted); flex-wrap:wrap; }
.nl-cal-legend span { display:inline-flex; align-items:center; gap:6px; }

.nl-dot { display:inline-block; width:10px; height:10px; border-radius:3px; flex:none; }
.nl-dot.is-scheduled { background:var(--adm-primary); }
.nl-dot.is-sent { background:#c9b3bd; }
.nl-dot.is-social { background:#3b6fd8; }
.nl-dot.is-missing { background:#fff6e5; border:1.5px dashed #d98f00; }

.nl-cal-grid { display:grid; grid-template-columns:repeat(7, minmax(0,1fr)); border:1px solid var(--adm-border); border-radius:12px; overflow:hidden; background:var(--adm-border); gap:1px; }
.nl-cal-head { background:var(--adm-tinted); font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.06em; color:var(--adm-fg-muted); padding:8px; text-align:center; }
.nl-cal-head.is-sunday { color:var(--adm-primary); }
.nl-cal-day { background:#fff; min-height:96px; padding:6px; display:flex; flex-direction:column; gap:4px; min-width:0; }
.nl-cal-day.is-sunday { background:#fffaf4; }
.nl-cal-day.is-out { background:#faf7f8; }
.nl-cal-day.is-out .nl-cal-num { opacity:.4; }
.nl-cal-day.is-past:not(.has-items) .nl-cal-num { opacity:.45; }
.nl-cal-day.is-missing { background:#fff6e5; box-shadow:inset 0 0 0 2px #f0c36d; }
.nl-cal-num { font-size:12px; font-weight:700; color:var(--adm-fg-2, #3d1a2a); }
.nl-cal-day.is-today .nl-cal-num { background:var(--adm-accent); color:#fff; border-radius:999px; width:22px; height:22px; display:flex; align-items:center; justify-content:center; }

.nl-cal-chip { display:flex; gap:4px; align-items:baseline; font-size:11px; line-height:1.3; border-radius:6px; padding:3px 6px; min-width:0; }
.nl-cal-chip.is-scheduled { background:var(--adm-primary); color:#fff; }
.nl-cal-chip.is-sent { background:#f1e8ec; color:#7a5a68; }
.nl-cal-chip.is-social { background:#e6eefc; color:#1f4590; box-shadow:inset 3px 0 0 #3b6fd8; }
.nl-cal-chip-time { font-weight:700; flex:none; opacity:.85; }
.nl-cal-chip-text { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.nl-cal-missing-tag { margin-top:auto; font-size:11px; font-weight:700; color:#8a5a00; }

.nl-cal-upcoming { margin-top:20px; background:#fff; border:1px solid var(--adm-border); border-radius:12px; padding:14px 18px; }
.nl-cal-upcoming ul { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:8px; }
.nl-cal-upcoming li { display:flex; align-items:flex-start; gap:10px; font-size:13px; }
.nl-cal-upcoming li .nl-dot { margin-top:4px; }
.nl-cal-up-date { font-weight:700; color:var(--adm-primary); }
.nl-cal-up-date em { font-weight:400; color:var(--adm-fg-muted); font-style:normal; }
.nl-cal-up-subject { color:var(--adm-fg-2, #3d1a2a); }
.nl-cal-up-tag { display:inline-block; font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:.05em; background:#e6eefc; color:#1f4590; border-radius:4px; padding:1px 5px; margin-right:6px; }
.nl-cal-up-subject a { color:inherit; }
.nl-cal-empty { font-size:13px; color:var(--adm-fg-muted); }
.nl-cal-note { font-size:11px; color:var(--adm-fg-muted); margin:12px 2px 0; }

@media (max-width: 720px) {
  .nl-cal-day { min-height:58px; padding:4px; }
  .nl-cal-head { padding:6px 2px; font-size:10px; letter-spacing:0; }
  .nl-cal-chip { padding:0; height:6px; border-radius:3px; }
  .nl-cal-chip-time, .nl-cal-chip-text { display:none; }
  .nl-cal-missing-tag { font-size:0; }
  .nl-cal-missing-tag::before { content:"!"; font-size:12px; }
  .nl-cal-title { font-size:17px; min-width:0; }
  .nl-cal-legend { width:100%; order:9; }
}
`;
