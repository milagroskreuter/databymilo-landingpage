"use client";
// Calendario general del hub: todo lo que sale (mails, notas, redes) y lo que
// Milo carga a mano, en un solo lugar. Acá se cargan los datos; la pantalla
// está en ./Calendar.jsx.
import { useEffect, useState } from "react";
import Link from "next/link";
import Calendar from "./Calendar";

const EMPTY_EXTRA = {
  corpo: [], skips: [], skipsAvailable: true, entries: [], entriesAvailable: true,
  blocked: [], blockedAvailable: true, content: [],
};

async function postJSON(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  const d = await res?.json().catch(() => ({}));
  return { ok: Boolean(res?.ok), data: d || {} };
}

export default function CalendarioPage() {
  const [broadcasts, setBroadcasts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState([]);
  const [meta, setMeta] = useState(null); // { connected, page, posts, error }
  const [extra, setExtra] = useState(EMPTY_EXTRA);

  async function loadEmails() {
    const res = await fetch("/api/admin/newsletter/broadcasts").catch(() => null);
    const d = await res?.json().catch(() => ({}));
    if (!res?.ok) throw new Error(d?.error || "No se pudieron traer los envíos de Resend");
    setBroadcasts(d.data || []);
  }

  async function loadMeta() {
    try {
      const res = await fetch("/api/admin/marketing/facebook");
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "No se pudo leer lo programado en Meta");
      setMeta(d);
    } catch (e) {
      setMeta({ connected: false, posts: [], error: e.message });
    }
  }

  async function loadExtra() {
    const res = await fetch("/api/admin/newsletter/calendar").catch(() => null);
    const d = await res?.json().catch(() => ({}));
    if (!res?.ok) throw new Error(d?.error || "No se pudo traer Corpo, contenido y lo cargado a mano");
    setExtra({
      corpo: d.corpo || [], skips: d.skips || [], skipsAvailable: d.skipsAvailable !== false,
      entries: d.entries || [], entriesAvailable: d.entriesAvailable !== false,
      blocked: d.blocked || [], blockedAvailable: d.blockedAvailable !== false,
      content: d.content || [],
    });
  }

  // Cada fuente carga por su lado: si una falla, el resto se ve igual
  async function load() {
    setLoading(true);
    const results = await Promise.allSettled([loadEmails(), loadMeta(), loadExtra()]);
    setErrors(results.filter((r) => r.status === "rejected").map((r) => r.reason?.message || "Error al cargar"));
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  // Marca o desmarca un día como "no mando" (se ve al instante y se guarda en Supabase)
  async function toggleSkip(day, list, skip) {
    const prev = extra.skips;
    const next = skip
      ? [...prev.filter((s) => !(s.day === day && s.list === list)), { day, list }]
      : prev.filter((s) => !(s.day === day && s.list === list));
    setExtra((x) => ({ ...x, skips: next }));
    const { ok, data } = await postJSON("/api/admin/newsletter/calendar", { day, list, skip });
    if (!ok) {
      setExtra((x) => ({ ...x, skips: prev }));
      alert(data.error || "No se pudo guardar. Probá de nuevo.");
    }
  }

  // Crea o edita algo cargado a mano. Devuelve un mensaje de error o null.
  async function saveEntry(entry) {
    const { ok, data } = await postJSON("/api/admin/newsletter/calendar/entries", entry);
    if (!ok) return data.error || "No se pudo guardar. Probá de nuevo.";
    setExtra((x) => ({
      ...x,
      entries: entry.id ? x.entries.map((e) => (e.id === entry.id ? data.entry : e)) : [...x.entries, data.entry],
    }));
    return null;
  }

  async function deleteEntry(id) {
    const res = await fetch(`/api/admin/newsletter/calendar/entries?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      const d = await res?.json().catch(() => ({}));
      return d?.error || "No se pudo borrar. Probá de nuevo.";
    }
    setExtra((x) => ({ ...x, entries: x.entries.filter((e) => e.id !== id) }));
    return null;
  }

  // Bloquea o desbloquea un día o un rango. Devuelve un mensaje de error o null.
  async function setBlocked(from, to, blocked, reason) {
    const { ok, data } = await postJSON("/api/admin/newsletter/calendar/blocked", { from, to, blocked, reason });
    if (!ok) return data.error || "No se pudo guardar. Probá de nuevo.";
    setExtra((x) => {
      const rest = x.blocked.filter((b) => b.day < from || b.day > to);
      return { ...x, blocked: blocked ? [...rest, ...(data.blocked || [])].sort((a, b) => a.day.localeCompare(b.day)) : rest };
    });
    return null;
  }

  return (
    <>
      <div className="adm-header">
        <h1>Calendario</h1>
        <Link href="/administracion-general/newsletter/compose" className="adm-btn adm-btn-secondary">
          ✦ Escribir email
        </Link>
      </div>
      <div className="adm-content">
        {errors.length > 0 && (
          <div className="adm-alert adm-alert-error" style={{ marginBottom: 12, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <span>{errors.join(" · ")}</span>
            <button className="adm-btn adm-btn-secondary adm-btn-sm" onClick={load}>Reintentar</button>
          </div>
        )}
        <Calendar
          broadcasts={broadcasts}
          corpo={extra.corpo}
          socialPosts={meta?.posts || []}
          content={extra.content}
          entries={extra.entries}
          skips={extra.skips}
          blocked={extra.blocked}
          skipsAvailable={extra.skipsAvailable}
          entriesAvailable={extra.entriesAvailable}
          blockedAvailable={extra.blockedAvailable}
          loading={loading}
          onReload={load}
          onToggleSkip={toggleSkip}
          onSaveEntry={saveEntry}
          onDeleteEntry={deleteEntry}
          onSetBlocked={setBlocked}
          sideFooter={<SideFooter meta={meta} onMetaChange={setMeta} />}
        />
      </div>
    </>
  );
}

/** Pie del panel lateral: conexión con Meta y de dónde sale cada cosa. */
function SideFooter({ meta, onMetaChange }) {
  return (
    <>
      <MetaConnect meta={meta} onChange={onMetaChange} />
      <details className="cal-side-section">
        <summary>¿De dónde sale cada cosa?</summary>
        <p>
          <strong>Carta:</strong> envíos a toda la lista desde “Escribir email” (los mails a una etiqueta o a personas sueltas no aparecen).
        </p>
        <p>
          <strong>Corpo:</strong> sale sola cuando se publica una nota del blog; un proceso revisa cada hora (al minuto 1), así que el mail
          llega como mucho una hora después de la hora de la nota.
        </p>
        <p><strong>Contenido:</strong> las piezas con fecha del calendario de contenido de Marketing.</p>
        <p><strong>Meta:</strong> lo programado en tu página de Facebook; cuando se publica deja de aparecer.</p>
        <p><strong>El resto</strong> lo cargás vos con “+ Agregar”. Con “Bloquear días” marcás los días en que no publicás ni mandás nada.</p>
      </details>
    </>
  );
}

/** Conexión con la página de Facebook para traer lo programado en Meta Business Suite. */
function MetaConnect({ meta, onChange }) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [pages, setPages] = useState(null);

  if (!meta) return null;

  async function save(pageId) {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/admin/marketing/facebook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, pageId }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "No se pudo conectar");
      if (d.choose) {
        setPages(d.pages || []);
      } else {
        onChange(d);
        setOpen(false);
        setToken("");
        setPages(null);
      }
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  }

  async function disconnect() {
    if (!confirm("¿Desconectar la página de Facebook? Dejan de verse las publicaciones programadas en el calendario.")) return;
    setBusy(true);
    await fetch("/api/admin/marketing/facebook", { method: "DELETE" }).catch(() => {});
    onChange({ connected: false, posts: [] });
    setBusy(false);
  }

  return (
    <div className="cal-side-section" style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <span style={{ fontWeight: 700, color: "var(--adm-fg-2, #3d1a2a)" }}>Meta:</span>
        {meta.connected ? (
          <span>página {meta.page?.name || meta.page?.id} · {meta.posts?.length || 0} programada{meta.posts?.length === 1 ? "" : "s"}</span>
        ) : (
          <span>sin conectar</span>
        )}
        <div style={{ flex: 1 }} />
        <button type="button" className="cal-text-btn" onClick={() => setOpen((v) => !v)} disabled={busy}>
          {open ? "Cancelar" : meta.connected ? "Cambiar token" : "Conectar"}
        </button>
        {meta.connected && <button type="button" className="cal-text-btn" onClick={disconnect} disabled={busy}>Desconectar</button>}
      </div>
      {meta.connected && meta.error && <div className="adm-alert adm-alert-error" style={{ marginTop: 8, fontSize: 12 }}>{meta.error}</div>}
      {open && (
        <div style={{ marginTop: 8 }}>
          {!meta.connected && (
            <p style={{ margin: "0 0 8px", lineHeight: 1.5 }}>
              Pegá el token de tu página de Facebook para ver acá lo programado en Meta Business Suite (Instagram sale junto con Facebook).
            </p>
          )}
          <div style={{ display: "flex", gap: 6 }}>
            <input
              type="password"
              className="adm-input"
              placeholder="Token de la página (EAA…)"
              value={token}
              onChange={(e) => { setToken(e.target.value); setPages(null); }}
              style={{ fontSize: 13, padding: "7px 10px" }}
              autoComplete="off"
            />
            <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={() => save()} disabled={busy || !token.trim()}>
              {busy ? "…" : "Conectar"}
            </button>
          </div>
          {pages && (
            <div style={{ marginTop: 8 }}>
              <div style={{ marginBottom: 6 }}>El token da acceso a varias páginas. ¿Cuál querés usar?</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {pages.map((p) => (
                  <button key={p.id} type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={() => save(p.id)} disabled={busy}>
                    {p.name || p.id}
                  </button>
                ))}
              </div>
            </div>
          )}
          {err && <div className="adm-alert adm-alert-error" style={{ marginTop: 8, fontSize: 12 }}>{err}</div>}
        </div>
      )}
    </div>
  );
}
