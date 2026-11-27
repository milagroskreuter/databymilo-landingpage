"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import EmailCalendar from "../EmailCalendar";

export default function CalendarioEnviosPage() {
  const [broadcasts, setBroadcasts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/newsletter/broadcasts");
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "No se pudieron traer los envíos de Resend");
      setBroadcasts(d.data || []);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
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
        {error ? (
          <div className="adm-alert adm-alert-error" style={{ marginBottom: 16 }}>
            {error}{" "}
            <button className="adm-btn adm-btn-secondary adm-btn-sm" onClick={load} style={{ marginLeft: 8 }}>Reintentar</button>
          </div>
        ) : (
          <EmailCalendar broadcasts={broadcasts || []} loading={loading} onReload={load} />
        )}
      </div>
    </>
  );
}
