"use client";
import { useState } from "react";
import { markSubscribed } from "@/app/components/subscribed";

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

// Suscripción desde /links a La carta del domingo y/o Edición Corpo, con el
// spoiler de la próxima carta si hay una programada.
export default function BioSubscribe({ nextCarta, preview = false }) {
  const [lists, setLists] = useState({ carta: true, corpo: false });
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle"); // idle | loading | done
  const [error, setError] = useState("");
  const [joined, setJoined] = useState([]);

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
      <section className="lk-sub is-done" aria-live="polite">
        <p className="lk-eyebrow">listo ✦</p>
        <p className="lk-sub-title">¡Ya estás adentro!</p>
        <p className="lk-sub-text">
          {both
            ? "Te llega la carta cada domingo y un aviso cada vez que suba una nota nueva."
            : joined.includes("carta")
              ? "Te llega la carta cada domingo a la mañana. Revisá promociones si no la ves."
              : "Te aviso por mail cada vez que suba una nota nueva a Edición Corpo."}
        </p>
      </section>
    );
  }

  return (
    <section className="lk-sub" aria-labelledby="lk-sub-title">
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
  );
}

