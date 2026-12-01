"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import EmailCalendar from "../EmailCalendar";

export default function CalendarioEnviosPage() {
  const [broadcasts, setBroadcasts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [meta, setMeta] = useState(null); // { connected, page, posts, error }
  // Edición Corpo + días "no mando" + lo cargado a mano
  const [extra, setExtra] = useState({ corpo: [], skips: [], skipsAvailable: true, entries: [], entriesAvailable: true });

  async function loadEmails() {
    try {
      const res = await fetch("/api/admin/newsletter/broadcasts");
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "No se pudieron traer los envíos de Resend");
      setBroadcasts(d.data || []);
    } catch (e) {
      setError(e.message);
    }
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
    try {
      const res = await fetch("/api/admin/newsletter/calendar");
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "No se pudo traer Edición Corpo");
      setExtra({
        corpo: d.corpo || [], skips: d.skips || [], skipsAvailable: d.skipsAvailable !== false,
        entries: d.entries || [], entriesAvailable: d.entriesAvailable !== false,
      });
    } catch (e) {
      setError(e.message);
    }
  }

  async function load() {
    setLoading(true);
    setError(null);
    await Promise.all([loadEmails(), loadMeta(), loadExtra()]);
    setLoading(false);
  }

  // Marca o desmarca un día como "no mando" (se ve al instante y se guarda en Supabase)
  async function toggleSkip(day, list, skip) {
    const prev = extra.skips;
    const next = skip
      ? [...prev.filter((s) => !(s.day === day && s.list === list)), { day, list }]
      : prev.filter((s) => !(s.day === day && s.list === list));
    setExtra((x) => ({ ...x, skips: next }));
    const res = await fetch("/api/admin/newsletter/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ day, list, skip }),
    }).catch(() => null);
    if (!res?.ok) {
      setExtra((x) => ({ ...x, skips: prev }));
      const d = await res?.json().catch(() => ({}));
      alert(d?.error || "No se pudo guardar. Probá de nuevo.");
    }
  }

  // Crea o edita algo cargado a mano. Devuelve un mensaje de error o null.
  async function saveEntry(entry) {
    const res = await fetch("/api/admin/newsletter/calendar/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    if (!res?.ok) return d?.error || "No se pudo guardar. Probá de nuevo.";
    setExtra((x) => ({
      ...x,
      entries: entry.id ? x.entries.map((e) => (e.id === entry.id ? d.entry : e)) : [...x.entries, d.entry],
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

  useEffect(() => { load(); }, []);

  return (
    <>
      <div className="adm-header">
        <h1>Calendario de envíos</h1>
        <Link href="/administracion-general/newsletter/compose" className="adm-btn adm-btn-primary">
          ✦ Escribir email
        </Link>
      </div>
      <div className="adm-content">
        <MetaConnect meta={meta} onChange={setMeta} />
        {error ? (
          <div className="adm-alert adm-alert-error" style={{ marginBottom: 16 }}>
            {error}{" "}
            <button className="adm-btn adm-btn-secondary adm-btn-sm" onClick={load} style={{ marginLeft: 8 }}>Reintentar</button>
          </div>
        ) : (
          <EmailCalendar
            broadcasts={broadcasts || []}
            corpo={extra.corpo}
            socialPosts={meta?.posts || []}
            skips={extra.skips}
            skipsAvailable={extra.skipsAvailable}
            loading={loading}
            onReload={load}
            onToggleSkip={toggleSkip}
            entries={extra.entries}
            entriesAvailable={extra.entriesAvailable}
            onSaveEntry={saveEntry}
            onDeleteEntry={deleteEntry}
          />
        )}
      </div>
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

  const showForm = !meta.connected || open;

  return (
    <div className="adm-card" style={{ marginBottom: 16, padding: "12px 16px", fontSize: 13 }}>
      {meta.connected && (
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span>
            <strong>Meta:</strong> página {meta.page?.name || meta.page?.id} ·{" "}
            {meta.posts?.length === 1 ? "1 publicación programada" : `${meta.posts?.length || 0} publicaciones programadas`}
          </span>
          <div style={{ flex: 1 }} />
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={() => setOpen((v) => !v)} disabled={busy}>
            {open ? "Cancelar" : "Cambiar token"}
          </button>
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={disconnect} disabled={busy}>Desconectar</button>
        </div>
      )}
      {meta.connected && meta.error && (
        <div className="adm-alert adm-alert-error" style={{ marginTop: 10 }}>{meta.error}</div>
      )}
      {showForm && (
        <div style={{ marginTop: meta.connected ? 12 : 0 }}>
          {!meta.connected && (
            <p style={{ margin: "0 0 8px" }}>
              <strong>Sumá lo programado en Meta Business Suite.</strong> Pegá el token de tu página de Facebook y vas a ver acá las
              publicaciones programadas (Instagram sale junto con Facebook).
            </p>
          )}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              type="password"
              className="adm-input"
              placeholder="Token de la página (EAA…)"
              value={token}
              onChange={(e) => { setToken(e.target.value); setPages(null); }}
              style={{ flex: "1 1 280px" }}
              autoComplete="off"
            />
            <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={() => save()} disabled={busy || !token.trim()}>
              {busy ? "Conectando…" : "Conectar"}
            </button>
          </div>
          {pages && (
            <div style={{ marginTop: 10 }}>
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
          {err && <div className="adm-alert adm-alert-error" style={{ marginTop: 10 }}>{err}</div>}
        </div>
      )}
    </div>
  );
}
