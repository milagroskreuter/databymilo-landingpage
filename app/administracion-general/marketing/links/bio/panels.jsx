"use client";
import { useState } from "react";
import { LinkIcon } from "@/lib/marketing/links/icons";
import { BIO_SOCIALS } from "@/lib/marketing/links/shared";
import { copyText } from "../util";
import { Field, ImageField, Section, Segmented, Tiles, Toggle } from "./controls";

const photoPv = (r) => <span className="mk-bio-pv-photo" style={{ borderRadius: r }} />;

export function ProfilePanel({ page, set, theme, setT, onError }) {
  const len = (k) => (page[k] || "").length;
  return (
    <div className="mk-bio-panel">
      <Section icon="◉" title="Foto" hint="Tu cara o tu logo, arriba de todo." defaultOpen>
        <ImageField value={page.photo_url} onChange={(v) => set("photo_url", v)} max={700} round emptyText="Sin foto" onError={onError} />
        <Field label="Forma">
          <Tiles
            cols={4}
            label="Forma de la foto"
            value={theme.profile.photoShape}
            onChange={(v) => setT("profile", { photoShape: v })}
            options={[
              { id: "circle", label: "Círculo", preview: photoPv("999px") },
              { id: "rounded", label: "Redondeada", preview: photoPv("28%") },
              { id: "square", label: "Cuadrada", preview: photoPv("4px") },
              { id: "hidden", label: "Sin foto", preview: <span className="mk-bio-pv-photo is-off" /> },
            ]}
          />
        </Field>
        {theme.profile.photoShape !== "hidden" ? (
          <div className="mk-bio-inline">
            <Field label="Tamaño">
              <Segmented
                label="Tamaño de la foto"
                value={theme.profile.photoSize}
                onChange={(v) => setT("profile", { photoSize: v })}
                options={[
                  { id: "s", label: "Chica" },
                  { id: "m", label: "Mediana" },
                  { id: "l", label: "Grande" },
                ]}
              />
            </Field>
            <Toggle label="Aro de color" hint="Usa el color de acento." checked={theme.profile.photoRing} onChange={(v) => setT("profile", { photoRing: v })} />
          </div>
        ) : null}
      </Section>

      <Section icon="✎" title="Nombre y bio" hint="Lo que la gente lee primero." defaultOpen>
        <div className="mk-bio-grid2">
          <Field label="Nombre" counter={`${len("name")}/60`}>
            <input className="adm-input" maxLength={60} value={page.name || ""} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Usuario" counter={`${len("handle")}/60`}>
            <input className="adm-input" maxLength={60} placeholder="@databymilo" value={page.handle || ""} onChange={(e) => set("handle", e.target.value)} />
          </Field>
        </div>
        <Field label="Bio corta" counter={`${len("bio")}/300`} hint="Podés usar Enter para separar en renglones.">
          <textarea className="adm-textarea" rows={3} maxLength={300} value={page.bio || ""} onChange={(e) => set("bio", e.target.value)} />
        </Field>
        <Field label="Alineación">
          <Tiles
            cols={2}
            label="Alineación del perfil"
            value={theme.profile.align}
            onChange={(v) => setT("profile", { align: v })}
            options={[
              {
                id: "center",
                label: "Centrado",
                preview: (
                  <span className="mk-bio-pv-lines is-center">
                    <i /> <i /> <i />
                  </span>
                ),
              },
              {
                id: "left",
                label: "A la izquierda",
                preview: (
                  <span className="mk-bio-pv-lines">
                    <i /> <i /> <i />
                  </span>
                ),
              },
            ]}
          />
        </Field>
      </Section>

      <Section icon="▁" title="Pie de página" hint="Una frase al final y el link a tu sitio.">
        <Field label="Frase al pie (opcional)" counter={`${len("footer")}/120`}>
          <input className="adm-input" maxLength={120} placeholder="Hecho con amor y datos ✦" value={page.footer || ""} onChange={(e) => set("footer", e.target.value)} />
        </Field>
        <Toggle label="Mostrar “databymilo.me” al final" checked={theme.extras.showSiteLink} onChange={(v) => setT("extras", { showSiteLink: v })} />
      </Section>
    </div>
  );
}

export function SocialsPanel({ page, set, theme, setT }) {
  const [copied, setCopied] = useState("");
  const [showAll, setShowAll] = useState(false);
  const socials = page.socials || {};
  const filled = BIO_SOCIALS.filter((s) => socials[s.id]);
  const visible = showAll ? BIO_SOCIALS : BIO_SOCIALS.filter((s) => socials[s.id] || ["instagram", "tiktok", "youtube", "linkedin", "threads"].includes(s.id));

  const copy = async (text, key) => {
    await copyText(text);
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? "" : c)), 1800);
  };

  return (
    <div className="mk-bio-panel">
      <Section icon="@" title="Tus redes" hint={`${filled.length} ${filled.length === 1 ? "red cargada" : "redes cargadas"} · dejá vacío lo que no uses`} defaultOpen>
        <div className="mk-bio-socials">
          {visible.map((s) => (
            <label key={s.id} className={`mk-bio-social${socials[s.id] ? " is-on" : ""}`}>
              <span className="mk-bio-social-ico">
                <LinkIcon id={s.id} size={16} />
              </span>
              <span className="mk-bio-social-name">{s.label}</span>
              <input
                className="adm-input"
                type={s.id === "email" ? "email" : "url"}
                placeholder={s.placeholder}
                value={socials[s.id] || ""}
                onChange={(e) => set("socials", { ...socials, [s.id]: e.target.value })}
              />
            </label>
          ))}
        </div>
        {!showAll ? (
          <button type="button" className="mk-bio-linkbtn" onClick={() => setShowAll(true)}>
            + Más redes (X, Facebook, Pinterest, Spotify, Substack, WhatsApp, email, sitio web)
          </button>
        ) : null}
      </Section>

      <Section icon="◎" title="Cómo se ven" hint="Dónde van los íconos y con qué estilo." defaultOpen>
        <Field label="Ubicación">
          <Segmented
            label="Ubicación de las redes"
            value={theme.socials.position}
            onChange={(v) => setT("socials", { position: v })}
            options={[
              { id: "top", label: "Arriba, debajo de la bio" },
              { id: "bottom", label: "Abajo, después de los botones" },
            ]}
          />
        </Field>
        <Field label="Estilo de los íconos">
          <Tiles
            cols={3}
            label="Estilo de los íconos"
            value={theme.socials.style}
            onChange={(v) => setT("socials", { style: v })}
            options={[
              { id: "outline", label: "Con borde", preview: <span className="mk-bio-pv-soc is-outline"><LinkIcon id="instagram" size={14} /></span> },
              { id: "filled", label: "Rellenos", preview: <span className="mk-bio-pv-soc is-filled"><LinkIcon id="instagram" size={14} /></span> },
              { id: "plain", label: "Solo ícono", preview: <span className="mk-bio-pv-soc"><LinkIcon id="instagram" size={18} /></span> },
            ]}
          />
        </Field>
      </Section>

      <Section icon="↗" title="Tu link para cada red" hint="Así sabés de qué red vino cada click.">
        <p className="mk-bio-hint" style={{ marginTop: 0 }}>
          Poné en la bio de cada red su link (con la red al final). Tocá uno para copiarlo:
        </p>
        <div className="mk-links-a-biourls">
          {["instagram", "tiktok", "linkedin", "threads", "youtube"].map((n) => {
            const u = `databymilo.me/links?from=${n}`;
            return (
              <button key={n} type="button" className="mk-links-a-chip" onClick={() => copy(`https://${u}`, n)}>
                {copied === n ? "Copiado ✓" : u}
              </button>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
