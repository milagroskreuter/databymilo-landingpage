"use client";
import { useState } from "react";
import { LinkIcon } from "@/lib/marketing/links/icons";
import { getBioSource, trackBio } from "@/lib/marketing/links/bioTrack";
import { getPaidCover } from "@/app/lib/paidCovers";

function startHref(slug) {
  const p = new URLSearchParams({
    utm_source: getBioSource() || "bio",
    utm_medium: "social",
    utm_campaign: "bio",
    utm_content: "empezar",
  });
  return `/recursos/${slug}?${p}`;
}

// "¿Por dónde empiezo?": la persona elige en qué momento está y ve solo lo que le sirve.
export default function BioStart({ paths, preview = false }) {
  const [active, setActive] = useState(null);
  const current = paths.find((p) => p.id === active) || null;

  const pick = (id) => {
    const next = id === active ? null : id;
    setActive(next);
    if (next && !preview) trackBio("empezar", next);
  };

  return (
    <div className="lk-start">
      <div className="lk-sec-head">
        <div>
          <p className="lk-eyebrow">elegí tu momento</p>
          <h2 className="lk-sec-title">¿Por dónde empiezo?</h2>
        </div>
      </div>

      <div className="lk-start-options">
        {paths.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`lk-start-opt${active === p.id ? " is-on" : ""}`}
            aria-pressed={active === p.id}
            aria-controls="lk-start-panel"
            onClick={() => pick(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div id="lk-start-panel" aria-live="polite">
        {current ? (
          <div className="lk-start-panel" key={current.id}>
            {current.hint ? <p className="lk-start-hint">{current.hint}</p> : null}
            <div className="lk-res-list">
              {current.items.map((r) => {
                const cover = r.isPaid ? getPaidCover(r.slug) : null;
                return (
                  <a
                    key={r.slug}
                    className={`lk-res${r.isPaid ? " is-paid" : ""}`}
                    href={preview ? undefined : startHref(r.slug)}
                    data-bio-sec="empezar-recurso"
                    data-bio-item={r.slug}
                  >
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className="lk-res-cover" src={cover.src} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <span className="lk-res-swatch" style={{ background: r.color }} aria-hidden="true">
                        <LinkIcon id={r.isPaid ? "book" : "gift"} size={18} />
                      </span>
                    )}
                    <span className="lk-res-body">
                      <span className="lk-res-title">{r.title}</span>
                      {r.type || r.pages ? (
                        <span className="lk-res-meta">{[r.type, r.pages].filter(Boolean).join(" · ")}</span>
                      ) : null}
                    </span>
                    <span className="lk-res-tag">{r.isPaid ? "Ver guía" : "Gratis"}</span>
                  </a>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
