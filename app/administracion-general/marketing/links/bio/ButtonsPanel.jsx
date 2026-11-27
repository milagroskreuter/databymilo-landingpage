"use client";
import { useEffect, useRef, useState } from "react";
import { LinkIcon } from "@/lib/marketing/links/icons";
import { fmt } from "../util";

function RowMenu({ onUp, onDown, canUp, canDown, onRemoveFromBio, onDelete }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const act = (fn) => () => {
    setOpen(false);
    fn();
  };
  return (
    <div className="mk-bio-menu" ref={ref}>
      <button type="button" className="mk-bio-iconbtn" onClick={() => setOpen((o) => !o)} aria-label="Más opciones" aria-expanded={open}>
        ⋯
      </button>
      {open && (
        <div className="mk-bio-menu-list" role="menu">
          <button type="button" role="menuitem" onClick={act(onUp)} disabled={!canUp}>
            ↑ Subir
          </button>
          <button type="button" role="menuitem" onClick={act(onDown)} disabled={!canDown}>
            ↓ Bajar
          </button>
          <button type="button" role="menuitem" onClick={act(onRemoveFromBio)}>
            Sacar de la página <small>(el link corto sigue andando)</small>
          </button>
          <button type="button" role="menuitem" className="is-danger" onClick={act(onDelete)}>
            Borrar del todo
          </button>
        </div>
      )}
    </div>
  );
}

export default function ButtonsPanel({ links, bio, onNew, onEdit, onPatch, onReorder, onRemove }) {
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);

  const move = (idx, dir) => {
    const ids = bio.map((l) => l.id);
    const j = idx + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    onReorder(ids);
  };

  const onDrop = (targetId) => {
    setOverId(null);
    if (!dragId || dragId === targetId) return;
    const ids = bio.map((l) => l.id).filter((id) => id !== dragId);
    ids.splice(ids.indexOf(targetId), 0, dragId);
    setDragId(null);
    onReorder(ids);
  };

  return (
    <div className="mk-bio-panel">
      <div className="mk-bio-card">
        <div className="mk-bio-card-head">
          <div>
            <b>Tus botones</b>
            <small>Arrastrá para ordenar · se guardan al instante · clicks de los últimos 30 días</small>
          </div>
          <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={onNew}>
            + Agregar botón
          </button>
        </div>

        {links == null ? (
          <div className="adm-skel" style={{ height: 140 }} />
        ) : bio.length === 0 ? (
          <button type="button" className="mk-bio-empty" onClick={onNew}>
            <span>＋</span>
            <b>Agregá tu primer botón</b>
            <small>Una guía, tu newsletter, un video… lo que quieras que la gente toque.</small>
          </button>
        ) : (
          <ul className="mk-bio-rows">
            {bio.map((l, i) => (
              <li
                key={l.id}
                draggable
                onDragStart={() => setDragId(l.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (overId !== l.id) setOverId(l.id);
                }}
                onDragLeave={() => setOverId((o) => (o === l.id ? null : o))}
                onDrop={() => onDrop(l.id)}
                onDragEnd={() => {
                  setDragId(null);
                  setOverId(null);
                }}
                className={`mk-bio-row${dragId === l.id ? " is-dragging" : ""}${overId === l.id && dragId !== l.id ? " is-over" : ""}${
                  l.active ? "" : " is-off"
                }${l.featured ? " is-featured" : ""}`}
              >
                <span className="mk-bio-grip" aria-hidden="true" title="Arrastrá para mover">
                  ⋮⋮
                </span>
                <span className="mk-bio-row-ico">{l.icon ? <LinkIcon id={l.icon} size={16} /> : <span>·</span>}</span>
                <button type="button" className="mk-bio-row-main" onClick={() => onEdit(l)} title="Editar botón">
                  <span className="mk-bio-row-title">{l.title}</span>
                  <span className="mk-bio-row-meta">
                    {l.featured ? <em className="mk-bio-pill is-feat">Destacado</em> : null}
                    {!l.active ? <em className="mk-bio-pill">Oculto</em> : null}
                    /go/{l.slug} · {fmt(l.clicks_30d)} clicks
                  </span>
                </button>
                <div className="mk-bio-row-actions">
                  <button
                    type="button"
                    className={`mk-bio-iconbtn${l.featured ? " is-on" : ""}`}
                    onClick={() => onPatch(l, { featured: !l.featured })}
                    title={l.featured ? "Quitar destacado" : "Destacar este botón"}
                    aria-label={l.featured ? "Quitar destacado" : "Destacar"}
                    aria-pressed={l.featured}
                  >
                    {l.featured ? "★" : "☆"}
                  </button>
                  <label className="mk-bio-mini-switch" title={l.active ? "Visible: tocá para ocultar" : "Oculto: tocá para mostrar"}>
                    <input type="checkbox" role="switch" checked={l.active} onChange={() => onPatch(l, { active: !l.active })} aria-label="Visible en la página" />
                    <span aria-hidden="true" />
                  </label>
                  <button type="button" className="mk-bio-iconbtn" onClick={() => onEdit(l)} title="Editar" aria-label="Editar">
                    ✎
                  </button>
                  <RowMenu
                    canUp={i > 0}
                    canDown={i < bio.length - 1}
                    onUp={() => move(i, -1)}
                    onDown={() => move(i, 1)}
                    onRemoveFromBio={() => onPatch(l, { in_bio: false }, "Botón sacado de /links (el link corto sigue andando)")}
                    onDelete={() => onRemove(l)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="mk-bio-hint">
        En cada botón elegís el texto, el ícono y a dónde lleva. El look de todos (colores, forma, efectos) se cambia en <b>Diseño</b>.
      </p>
    </div>
  );
}
