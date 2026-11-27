"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import BioView from "@/app/links/BioView";
import { LINKS_FONT_VARS } from "@/lib/marketing/links/fonts";
import { normalizeTheme } from "@/lib/marketing/links/theme";
import { api } from "./util";
import ButtonsPanel from "./bio/ButtonsPanel";
import DesignPanel from "./bio/DesignPanel";
import { ProfilePanel, SocialsPanel } from "./bio/panels";
import "@/app/links/links.css";
import "./bio/bio-editor.css";

const SECTIONS = [
  { id: "buttons", label: "Botones", icon: "☰" },
  { id: "profile", label: "Perfil", icon: "◉" },
  { id: "design", label: "Diseño", icon: "✦" },
  { id: "socials", label: "Redes", icon: "@" },
];

const withTheme = (p) => ({ ...p, theme: normalizeTheme(p?.theme) });

export default function BioTab({ links, onEdit, onPatch, onReorder, onRemove, onSavedSettings, onError }) {
  const [page, setPage] = useState(null);
  const [saved, setSaved] = useState(null);
  const [saving, setSaving] = useState(false);
  const [section, setSection] = useState("buttons");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const saveRef = useRef(null);

  useEffect(() => {
    api("/settings")
      .then((d) => {
        const p = withTheme(d.page);
        setPage(p);
        setSaved(p);
      })
      .catch((err) => onError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dirty = !!page && !!saved && JSON.stringify(page) !== JSON.stringify(saved);

  const set = (k, v) => setPage((p) => ({ ...p, [k]: v }));
  const setT = (group, patch) =>
    setPage((p) => ({ ...p, theme: { ...p.theme, preset: "", [group]: { ...p.theme[group], ...patch } } }));
  const applyPreset = (preset) =>
    setPage((p) => ({
      ...p,
      // La imagen de fondo que hayas subido se guarda por si volvés a "Imagen".
      theme: { ...normalizeTheme(preset.theme), bg: { ...preset.theme.bg, image: p.theme.bg.image } },
    }));

  const save = useCallback(async () => {
    if (!page || saving) return;
    setSaving(true);
    try {
      const d = await api("/settings", { method: "PUT", body: JSON.stringify(page) });
      const p = withTheme(d.page);
      setPage(p);
      setSaved(p);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2200);
      onSavedSettings();
    } catch (err) {
      onError(err.message);
    }
    setSaving(false);
  }, [page, saving, onSavedSettings, onError]);
  saveRef.current = save;

  // Ctrl/Cmd + S guarda; avisar antes de cerrar con cambios sin guardar.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const bio = (links ?? []).filter((l) => l.in_bio).sort((a, b) => a.bio_order - b.bio_order);
  const previewLinks = bio.filter((l) => l.active);
  const newButton = () => onEdit({ in_bio: true, dest_type: "url", add_utm: true, active: true });

  return (
    <div className={`mk-bio ${LINKS_FONT_VARS}`}>
      <div className="mk-bio-editor">
        <nav className="mk-bio-nav" role="tablist" aria-label="Secciones del editor">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={section === s.id}
              className={`mk-bio-nav-btn${section === s.id ? " is-on" : ""}`}
              onClick={() => setSection(s.id)}
            >
              <span className="mk-bio-nav-ico" aria-hidden="true">
                {s.icon}
              </span>
              {s.label}
              {s.id === "buttons" && links ? <span className="mk-bio-count">{bio.length}</span> : null}
            </button>
          ))}
        </nav>

        {section === "buttons" ? (
          <ButtonsPanel
            links={links}
            bio={bio}
            onNew={newButton}
            onEdit={onEdit}
            onPatch={onPatch}
            onReorder={onReorder}
            onRemove={onRemove}
          />
        ) : !page ? (
          <div className="adm-skel" style={{ height: 320 }} />
        ) : section === "profile" ? (
          <ProfilePanel page={page} set={set} theme={page.theme} setT={setT} onError={onError} />
        ) : section === "design" ? (
          <DesignPanel page={page} links={previewLinks} theme={page.theme} setT={setT} applyPreset={applyPreset} onError={onError} />
        ) : (
          <SocialsPanel page={page} set={set} theme={page.theme} setT={setT} />
        )}

        {page ? (
          <div className={`mk-bio-savebar${dirty ? " is-dirty" : ""}`} role="region" aria-label="Guardar cambios">
            <span className="mk-bio-savebar-msg">
              {dirty ? (
                <>
                  <i className="mk-bio-dot-live" aria-hidden="true" /> Tenés cambios sin guardar
                </>
              ) : justSaved ? (
                "Guardado ✓ Ya está en databymilo.me/links"
              ) : (
                "Todo guardado. Los cambios se ven en la vista previa antes de guardar."
              )}
            </span>
            {dirty ? (
              <span className="mk-bio-savebar-actions">
                <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={() => setPage(saved)} disabled={saving}>
                  Descartar
                </button>
                <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={save} disabled={saving} title="Ctrl + S">
                  {saving ? "Guardando…" : "Guardar cambios"}
                </button>
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      <aside className={`mk-bio-preview${previewOpen ? " is-open" : ""}`} aria-label="Vista previa">
        <div className="mk-bio-preview-head">
          <span>
            Vista previa en vivo {dirty ? <em className="mk-bio-pill is-feat">sin guardar</em> : null}
          </span>
          <button type="button" className="mk-bio-preview-close" onClick={() => setPreviewOpen(false)} aria-label="Cerrar vista previa">
            ✕
          </button>
        </div>
        <div className="mk-bio-phone">
          <div className="mk-bio-phone-screen">
            {page ? <BioView as="div" preview page={page} links={previewLinks} /> : <div className="adm-skel" style={{ height: "100%" }} />}
          </div>
        </div>
        <a className="mk-bio-preview-open" href="/links?preview=1" target="_blank" rel="noopener noreferrer">
          Abrir la página real ↗ <small>(muestra lo guardado)</small>
        </a>
      </aside>

      <button type="button" className="mk-bio-preview-fab" onClick={() => setPreviewOpen(true)}>
        👁 Vista previa
      </button>
    </div>
  );
}
