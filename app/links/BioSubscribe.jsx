"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { markSubscribed } from "@/app/components/subscribed";
import { trackBio } from "@/lib/marketing/links/bioTrack";

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,63}$/;

// "domingo 6 de diciembre", siempre en hora de Argentina.
function cartaDay(iso) {
  try {
    return new Date(iso).toLocaleDateString("es-AR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "America/Argentina/Buenos_Aires",
    });
  } catch {
    return "";
  }
}

function startDownload(href) {
  const a = document.createElement("a");
  a.href = href;
  a.download = "";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// Después de suscribirse: el recurso gratis más nuevo, a un toque.
// Si se sumó a la carta, se descarga ahí mismo (y le llega también por mail);
// si eligió solo Edición Corpo, va a la página del recurso, para no sumarla a una lista que no pidió.
function NextStep({ step, email, joinedCarta }) {
  const [state, setState] = useState("idle"); // idle | loading | done | error

  if (!step) return null;
  const label = `${step.title}${step.type ? ` · ${step.type.split("·")[0].trim()}` : ""}`;

  if (!joinedCarta || state === "error") {
    return (
      <a className="lk-next" href={step.href} data-bio-sec="paso-siguiente" data-bio-item={step.slug}>
        <span className="lk-next-tag">mientras llega tu primer mail</span>
        <span className="lk-next-title">Llevate gratis: {label}</span>
        <span className="lk-next-cta">Descargar →</span>
      </a>
    );
  }

  const get = async () => {
    if (state !== "idle") return;
    setState("loading");
    trackBio("paso-siguiente", step.slug);
    try {
      const res = await fetch("/api/recursos/pedir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: step.slug, email }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error();
      if (d.href) startDownload(d.href);
      setState("done");
    } catch {
      setState("error");
    }
  };

  return (
    <button
      type="button"
      className={`lk-next${state === "done" ? " is-done" : ""}`}
      onClick={get}
      disabled={state !== "idle"}
    >
      <span className="lk-next-tag">mientras llega el domingo</span>
      <span className="lk-next-title">Llevate gratis: {label}</span>
      <span className="lk-next-cta">
        {state === "loading"
          ? "Preparándolo…"
          : state === "done"
            ? "¡Listo! Se está descargando y también te lo mandé al mail ✦"
            : "Descargar ahora →"}
      </span>
    </button>
  );
}

// Suscripción desde /links a La carta del domingo y/o Edición Corpo, con el
// spoiler de la próxima carta si hay una programada. En el celu, cuando el
// formulario queda atrás, aparece un botón fijo abajo que lleva de vuelta a él.
export default function BioSubscribe({ nextCarta, nextStep = null, preview = false }) {
  const [lists, setLists] = useState({ carta: true, corpo: false });
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle"); // idle | loading | done
  const [error, setError] = useState("");
  const [joined, setJoined] = useState([]);
  const [sticky, setSticky] = useState(false);
  const [already, setAlready] = useState(false);
  const [portal, setPortal] = useState(null);
  const sectionRef = useRef(null);
  const inputRef = useRef(null);

  // Ya suscripta desde otro formulario del sitio: no se le insiste con el botón fijo.
  // El botón fijo se dibuja en la raíz de la página: las secciones tienen animación
  // de entrada (translate) y un position: fixed adentro dejaría de quedar fijo.
  useEffect(() => {
    try {
      setAlready(localStorage.getItem("popup_subscribed") === "1");
    } catch {}
    setPortal(sectionRef.current?.closest(".mk-links-page") || null);
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (preview || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => setSticky(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [preview, state]);

  const backToForm = () => {
    trackBio("sticky");
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 450);
  };

  const toggle = (id) => {
    setError("");
    setLists((l) => ({ ...l, [id]: !l[id] }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (preview) return;
    const chosen = Object.keys(lists).filter((k) => lists[k]);
    const trimmed = email.trim();
    if (chosen.length === 0) return setError("Elegí al menos una de las dos.");
    if (!trimmed) return setError("Escribí tu email para sumarte.");
    if (!EMAIL_RE.test(trimmed)) return setError("Ese email no parece válido.");
    setState("loading");
    setError("");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, lists: chosen }),
      });
      if (!res.ok) throw new Error();
      const json = await res.json().catch(() => ({}));
      markSubscribed();
      trackBio("suscripcion", chosen.join("-"));
      setJoined(Array.isArray(json.lists) && json.lists.length ? json.lists : chosen);
      setState("done");
    } catch {
      setState("idle");
      setError("Ups, algo se enredó. Probá de nuevo en un ratito.");
    }
  };

  const day = nextCarta?.scheduledAt ? cartaDay(nextCarta.scheduledAt) : "";

  if (state === "done") {
    const both = joined.includes("carta") && joined.includes("corpo");
    return (
      <section className="lk-sub is-done" aria-live="polite" ref={sectionRef}>
        <p className="lk-eyebrow">listo ✦</p>
        <p className="lk-sub-title">¡Ya estás adentro!</p>
        <p className="lk-sub-text">
          {both
            ? "Te llega la carta cada domingo y un aviso cada vez que suba una nota nueva."
            : joined.includes("carta")
              ? "Te llega la carta cada domingo a la mañana. Revisá promociones si no la ves."
              : "Te aviso por mail cada vez que suba una nota nueva a Edición Corpo."}
        </p>
        <NextStep step={nextStep} email={email.trim()} joinedCarta={joined.includes("carta")} />
      </section>
    );
  }

  return (
    <>
      <section className="lk-sub" aria-labelledby="lk-sub-title" ref={sectionRef}>
        <p className="lk-eyebrow">gratis, directo a tu mail</p>
        <h2 className="lk-sub-title" id="lk-sub-title">
          Sumate a mis mails
        </h2>

        <form noValidate onSubmit={submit}>
          <div className="lk-sub-options" role="group" aria-label="Elegí qué querés recibir">
            <label className={`lk-sub-opt${lists.carta ? " is-on" : ""}`}>
              <input type="checkbox" checked={lists.carta} onChange={() => toggle("carta")} />
              <span className="lk-sub-check" aria-hidden="true" />
              <span className="lk-sub-opt-body">
                <span className="lk-sub-opt-name">La carta del domingo</span>
                <span className="lk-sub-opt-desc">Una carta por semana sobre tech, data y la vida en una corpo.</span>
                {nextCarta?.subject ? (
                  <span className="lk-spoiler">
                    <span className="lk-spoiler-tag">spoiler{day ? ` · ${day}` : ""}</span>
                    <span className="lk-spoiler-title">«{nextCarta.subject}»</span>
                  </span>
                ) : null}
              </span>
            </label>

            <label className={`lk-sub-opt${lists.corpo ? " is-on" : ""}`}>
              <input type="checkbox" checked={lists.corpo} onChange={() => toggle("corpo")} />
              <span className="lk-sub-check" aria-hidden="true" />
              <span className="lk-sub-opt-body">
                <span className="lk-sub-opt-name">Edición Corpo</span>
                <span className="lk-sub-opt-desc">Un aviso cortito cada vez que publico una nota nueva.</span>
              </span>
            </label>
          </div>

          <div className="lk-sub-row">
            <input
              ref={inputRef}
              className="lk-sub-input"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="tu@email.com"
              aria-label="Tu email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError("");
              }}
              disabled={preview}
            />
            <button className="lk-sub-btn" type="submit" disabled={state === "loading"}>
              {state === "loading" ? "Sumando…" : "Suscribirme"}
            </button>
          </div>
          {error ? (
            <p className="lk-sub-error" role="alert">
              {error}
            </p>
          ) : (
            <p className="lk-sub-fine">Sin spam. Te das de baja con un click.</p>
          )}
        </form>
      </section>
      {!preview && !already && portal
        ? createPortal(
            <div className={`lk-sticky${sticky ? " is-on" : ""}`} aria-hidden={!sticky}>
              <button type="button" className="lk-sticky-btn" onClick={backToForm} tabIndex={sticky ? 0 : -1}>
                Sumate a mis mails, es gratis ✦
              </button>
            </div>,
            portal,
          )
        : null}
    </>
  );
}
