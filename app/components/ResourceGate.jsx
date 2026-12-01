"use client";
// Formulario de descarga de un recurso gratis: a cambio del mail, la persona se
// suma a La carta del domingo y le llega el PDF por mail (así quedan solo mails
// reales). Si ya estaba en la carta, lo baja al toque sin esperar el mail.
import { useEffect, useState } from "react";
import { track } from "@vercel/analytics";
import { markSubscribed } from "./subscribed";

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,63}$/;
// Mail con el que esta persona ya pidió un recurso en este navegador
const SAVED_EMAIL_KEY = "dbm_resource_email";

const labelStyle = {
  fontFamily: "var(--font-body)",
  fontWeight: 700,
  fontSize: 10,
  letterSpacing: ".18em",
  textTransform: "uppercase",
  color: "var(--vino)",
};

const underlineInput = (error) => ({
  width: "100%",
  boxSizing: "border-box",
  border: "none",
  borderBottom: `1.5px ${error ? "solid" : "dashed"} ${error ? "var(--rosa)" : "rgba(139,26,74,.4)"}`,
  background: "transparent",
  padding: "10px 0",
  fontFamily: "var(--font-display)",
  fontStyle: "italic",
  fontSize: 18,
  color: "var(--ink)",
  outline: "none",
});

const bigText = {
  fontFamily: "var(--font-display)",
  fontStyle: "italic",
  fontSize: 22,
  color: "var(--vino)",
  lineHeight: 1.35,
  margin: 0,
};

const smallText = {
  fontFamily: "var(--font-body)",
  fontSize: 13,
  color: "var(--fg-2)",
  lineHeight: 1.6,
  margin: "10px 0 0",
};

function startDownload(href) {
  const a = document.createElement("a");
  a.href = href;
  a.download = "";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export default function ResourceGate({ slug, title }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [savedEmail, setSavedEmail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // null | { mode: "sent", email } | { mode: "download", href }
  const [done, setDone] = useState(null);

  useEffect(() => {
    try { setSavedEmail(localStorage.getItem(SAVED_EMAIL_KEY)); } catch {}
  }, []);

  async function request(addr, firstName) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/recursos/pedir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, email: addr, name: firstName || "" }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "");
      markSubscribed();
      try { localStorage.setItem(SAVED_EMAIL_KEY, addr); } catch {}
      track("resource_request", { slug, title, existing: Boolean(d.href) });
      if (d.href) {
        startDownload(d.href);
        setDone({ mode: "download", href: d.href, existing: d.status === "existing", mailed: d.mailed });
      } else {
        setDone({ mode: "sent", email: addr });
      }
    } catch (e) {
      setError(e.message || "Ups, algo se enredó. Probá de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) { setError("Escribí tu email para recibir el recurso."); return; }
    if (!EMAIL_RE.test(trimmed)) { setError("Ese email no parece válido."); return; }
    request(trimmed, name.trim());
  }

  const box = {
    padding: "28px 26px",
    borderRadius: 14,
    background: "var(--rosa-50)",
    border: "1px dashed rgba(139,26,74,.3)",
    maxWidth: 560,
  };

  if (done?.mode === "sent") {
    return (
      <div style={box} role="status">
        <p style={bigText}>¡Listo! Te lo mandé a {done.email} ✦</p>
        <p style={smallText}>
          Revisá tu bandeja de entrada (y por las dudas, spam o promociones). Ya estás en La carta del domingo:
          el próximo domingo te llega la primera.
        </p>
      </div>
    );
  }

  if (done?.mode === "download") {
    return (
      <div style={box} role="status">
        <p style={bigText}>
          {done.existing ? "Ya estabas en la carta, así que acá lo tenés ✦" : "¡Listo! Ya estás en la carta, acá lo tenés ✦"}
        </p>
        <p style={smallText}>
          Si la descarga no arrancó sola,{" "}
          <a href={done.href} download style={{ color: "var(--vino)", fontWeight: 700 }}>tocá acá</a>.
          {done.mailed ? " También te lo mandé por mail." : ""}
        </p>
      </div>
    );
  }

  return (
    <div style={box}>
      <div style={{ ...labelStyle, marginBottom: 10 }}>Gratis a cambio de tu mail</div>
      <p
        style={{
          fontFamily: "var(--font-display)",
          fontStyle: "italic",
          fontWeight: 700,
          fontSize: "clamp(20px, 2.6vw, 24px)",
          color: "var(--ink)",
          margin: "0 0 6px",
          lineHeight: 1.25,
        }}
      >
        {savedEmail ? "¡Hola de nuevo! ✦" : "Te lo mando por mail"}
      </p>
      <p style={{ ...smallText, margin: "0 0 16px" }}>
        {savedEmail ? (
          <>Como ya estás en <strong>La carta del domingo</strong>, lo bajás directo.</>
        ) : (
          <>
            Dejame tu mail y te llega el PDF al toque. Además te sumás a <strong>La carta del domingo</strong>, mi newsletter
            semanal con data, carrera y cosas que no digo en redes.
          </>
        )}
      </p>

      {savedEmail && (
        <div style={{ marginBottom: 16 }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={loading}
            onClick={() => request(savedEmail)}
            style={{ opacity: loading ? 0.65 : 1, fontSize: 15, padding: "14px 28px" }}
          >
            {loading ? "Un segundo…" : "Descargar →"}
          </button>
          <div style={{ ...smallText, fontSize: 12, marginTop: 8 }}>
            Como {savedEmail} ·{" "}
            <button
              type="button"
              onClick={() => setSavedEmail(null)}
              style={{ background: "none", border: "none", padding: 0, font: "inherit", color: "var(--vino)", textDecoration: "underline", cursor: "pointer" }}
            >
              usar otro mail
            </button>
          </div>
          {error && <ErrorLine text={error} />}
        </div>
      )}

      {!savedEmail && (
        <form noValidate onSubmit={submit}>
          <div style={{ marginBottom: 14 }}>
            <label style={labelStyle} htmlFor={`rg-name-${slug}`}>
              ¿Cómo te llaman?
              <span style={{ fontWeight: 400, opacity: 0.6, marginLeft: 6 }}>opcional</span>
            </label>
            <input
              id={`rg-name-${slug}`}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ana, Lu, Mili..."
              autoComplete="given-name"
              maxLength={80}
              style={{ ...underlineInput(false), marginTop: 6 }}
            />
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
            <div style={{ flex: "1 1 220px", minWidth: 0 }}>
              <label style={labelStyle} htmlFor={`rg-email-${slug}`}>Tu email</label>
              <input
                id={`rg-email-${slug}`}
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }}
                placeholder="tu@email.com"
                autoComplete="email"
                style={{ ...underlineInput(!!error), marginTop: 6 }}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{ opacity: loading ? 0.65 : 1 }}
            >
              {loading ? "Enviando…" : "Mandámelo →"}
            </button>
          </div>
          {error && <ErrorLine text={error} />}
        </form>
      )}

      <p style={{ ...smallText, fontSize: 12, color: "var(--fg-3)", marginTop: 14 }}>
        Te sumás a La carta del domingo y te podés dar de baja cuando quieras con un clic. No comparto tu mail con nadie.
      </p>
    </div>
  );
}

function ErrorLine({ text }) {
  return (
    <div
      role="alert"
      style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: 13, color: "var(--rosa)", marginTop: 8 }}
    >
      ✦ {text}
    </div>
  );
}
