"use client";
import { useEffect, useState } from "react";
import { api, fmt, netColor, netLabel, PERIODS } from "./util";
import { RankList } from "./charts";

const DEVICE_LABEL = { mobile: "Celular", desktop: "Compu", tablet: "Tablet" };
const pct = (v) => (v == null ? "—" : `${Math.round(v * 1000) / 10}%`);

// Qué parte de la bio se toca más: para decidir qué dejar arriba y qué sacar.
export default function SectionsTab() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    setError("");
    api(`/sections?days=${days}`)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setPicked((p) => (p && d.sections.some((s) => s.id === p) ? p : d.sections[0]?.id || null));
      })
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [days]);

  const detail = data?.sections.find((s) => s.id === picked) || null;

  return (
    <>
      <div className="mk-links-a-filters">
        <div className="mk-links-a-seg">
          {PERIODS.map((p) => (
            <button key={p.days} type="button" className={days === p.days ? "is-active" : ""} onClick={() => setDays(p.days)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="adm-alert adm-alert-error">{error}</div>}
      {!data && !error && <div className="adm-skel" style={{ height: 260 }} />}

      {data && (
        <>
          <div className="adm-stats-grid mk-links-a-kpis">
            <div className="adm-stat-card">
              <div className="adm-stat-label">Visitas a la bio</div>
              <div className="adm-stat-value">{fmt(data.views)}</div>
              <div className="adm-stat-sub">últimos {data.days} días</div>
            </div>
            <div className="adm-stat-card">
              <div className="adm-stat-label">Personas</div>
              <div className="adm-stat-value">{fmt(data.viewers)}</div>
              <div className="adm-stat-sub">únicas por día</div>
            </div>
            <div className="adm-stat-card">
              <div className="adm-stat-label">Suscripciones desde la bio</div>
              <div className="adm-stat-value">{fmt(data.subscriptions)}</div>
              <div className="adm-stat-sub">{data.subscribeRate != null ? `${pct(data.subscribeRate)} de las personas` : ""}</div>
            </div>
            <div className="adm-stat-card">
              <div className="adm-stat-label">Bots descartados</div>
              <div className="adm-stat-value">{fmt(data.bots)}</div>
              <div className="adm-stat-sub">vistas previas de redes, crawlers</div>
            </div>
          </div>

          {data.views === 0 && data.sections.length === 0 ? (
            <section className="adm-card">
              <p className="mk-links-a-muted" style={{ margin: 0 }}>
                Todavía no hay datos en este período. Se empezó a contar el 3 de diciembre: cada visita y cada click en la
                bio aparece acá.
              </p>
            </section>
          ) : (
            <div className="mk-links-a-grid3">
              <section className="adm-card">
                <div className="adm-section-title" style={{ marginTop: 0 }}>
                  Qué tocan en tu bio
                </div>
                <p className="mk-links-a-muted" style={{ marginTop: -4 }}>
                  Personas que tocaron cada sección y qué % de las visitas representan. Tocá una para ver el detalle.
                </p>
                <RankList
                  items={[...data.sections]
                    .sort((a, b) => b.people - a.people)
                    .map((s) => ({
                      key: s.id,
                      label: s.id === picked ? `▸ ${s.label}` : s.label,
                      value: s.people,
                      sub: `· ${pct(s.rate)} · ${fmt(s.clicks)} clicks`,
                      color: s.id === "suscripcion" ? "var(--adm-primary)" : undefined,
                    }))}
                  onPick={(it) => setPicked(it.key)}
                />
              </section>

              <section className="adm-card">
                <div className="adm-section-title" style={{ marginTop: 0 }}>
                  {detail ? detail.label : "Detalle"}
                </div>
                {detail ? (
                  <RankList
                    items={detail.items.map((i) => ({ key: i.key, label: i.label, value: i.count }))}
                    empty="Esta sección no tiene detalle."
                  />
                ) : (
                  <p className="mk-links-a-muted">Elegí una sección.</p>
                )}
              </section>

              <section className="adm-card">
                <div className="adm-section-title" style={{ marginTop: 0 }}>
                  De dónde llegan
                </div>
                <RankList
                  items={data.viewsByNetwork.map((n) => ({
                    key: n.key,
                    label: netLabel(n.key),
                    value: n.count,
                    color: netColor(n.key),
                  }))}
                />
                <div style={{ height: 12 }} />
                <RankList
                  items={data.viewsByDevice.map((n) => ({
                    key: n.key,
                    label: DEVICE_LABEL[n.key] || n.key || "—",
                    value: n.count,
                    color: "var(--adm-primary)",
                  }))}
                />
              </section>
            </div>
          )}
        </>
      )}
    </>
  );
}
