import { LinkIcon } from "@/lib/marketing/links/icons";
import { BIO_SOCIALS } from "@/lib/marketing/links/shared";
import { normalizeTheme, themeClasses, themeVars } from "@/lib/marketing/links/theme";
import { LINKS_FONT_VARS } from "@/lib/marketing/links/fonts";
import BioSubscribe from "./BioSubscribe";
import BioVideos from "./BioVideos";
import BioStart from "./BioStart";
import { getPaidCover } from "@/app/lib/paidCovers";

// Links internos desde la bio: llevan UTM para ver en las estadísticas qué vino
// de acá. BioTracker cambia utm_source por la red de origen cuando la conoce.
function bioHref(path, content) {
  const p = new URLSearchParams({ utm_source: "bio", utm_medium: "social", utm_campaign: "bio", utm_content: content });
  return `${path}?${p}`;
}

// Las fechas de las notas son días sueltos (sin hora): se muestran tal cual.
function noteDate(day) {
  if (!day) return "";
  try {
    return new Date(day).toLocaleDateString("es-AR", { day: "numeric", month: "long", timeZone: "UTC" });
  } catch {
    return "";
  }
}

function SectionHead({ eyebrow, title, action }) {
  return (
    <div className="lk-sec-head">
      <div>
        {eyebrow ? <p className="lk-eyebrow">{eyebrow}</p> : null}
        <h2 className="lk-sec-title">{title}</h2>
      </div>
      {action}
    </div>
  );
}

// Dibujo de la página /links. Lo usan la página pública y la vista previa en vivo
// del admin (preview = true: los links no navegan). `extras` trae lo automático
// (suscripción, nota, recursos, YouTube); el admin no lo pasa y ve un aviso.
export default function BioView({ page, links, extras = null, preview = false, as: Tag = "main" }) {
  const theme = normalizeTheme(page?.theme);
  const socials = BIO_SOCIALS.filter((s) => page?.socials?.[s.id]).map((s) => ({
    ...s,
    href: s.id === "email" ? `mailto:${page.socials.email}` : page.socials[s.id],
  }));
  const showPhoto = page?.photo_url && theme.profile.photoShape !== "hidden";
  const go = (href) => (preview ? undefined : href);

  const socialRow =
    socials.length > 0 ? (
      <div className="mk-links-socials">
        {socials.map((s) => (
          <a
            key={s.id}
            href={go(s.href)}
            target={preview || s.id === "email" ? undefined : "_blank"}
            rel={preview ? undefined : "noopener noreferrer"}
            aria-label={s.label}
            title={s.label}
            className="mk-links-social"
            data-bio-sec="redes"
            data-bio-item={s.id}
          >
            <LinkIcon id={s.id} size={18} />
          </a>
        ))}
      </div>
    ) : null;

  let i = 0;
  const delay = () => ({ "--lk-i": i++ });

  const post = extras?.latestPost;
  const free = extras?.freeResources ?? [];
  const paid = extras?.paidResources ?? [];
  const top = extras?.topPosts ?? [];
  const start = extras?.startPaths ?? [];
  const yt = extras?.youtube ?? { url: "", videos: [] };
  const ytUrl = page?.socials?.youtube || yt.url;

  return (
    <Tag
      className={`mk-links-page ${themeClasses(theme)} ${LINKS_FONT_VARS}${preview ? " is-preview" : ""}`}
      style={themeVars(theme)}
    >
      <div className="mk-links-col">
        <header className="mk-links-head" style={delay()}>
          {showPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="mk-links-photo"
              src={page.photo_url}
              alt={page.name || "Milo"}
              width={148}
              height={148}
              fetchPriority={preview ? undefined : "high"}
            />
          ) : null}
          <h1 className="mk-links-name">{page?.name}</h1>
          {page?.handle ? <p className="mk-links-handle">{page.handle}</p> : null}
          {page?.bio ? <p className="mk-links-bio">{page.bio}</p> : null}
        </header>

        {theme.socials.position === "top" && socialRow ? <div style={delay()}>{socialRow}</div> : null}

        {/* Botones que se cargan a mano en el admin (lanzamientos, promos del momento). */}
        {links.length > 0 || (preview && !extras) ? (
          <nav className="mk-links-list" aria-label="Links">
            {links.length === 0 ? (
              <a className="mk-links-btn" style={delay()}>
                <span className="mk-links-btn-text">Tus botones van a aparecer acá</span>
                {theme.button.arrow ? (
                  <span className="mk-links-btn-arrow" aria-hidden="true">
                    →
                  </span>
                ) : null}
              </a>
            ) : (
              links.map((l) => (
                <a
                  key={l.id}
                  href={go(`/go/${l.slug}?via=bio`)}
                  data-mk-bio={preview ? undefined : ""}
                  data-bio-sec="boton"
                  data-bio-item={l.slug}
                  className={`mk-links-btn${l.featured ? " is-featured" : ""}${l.icon ? " has-icon" : ""}`}
                  style={delay()}
                >
                  {l.icon ? (
                    <span className="mk-links-btn-icon">
                      <LinkIcon id={l.icon} />
                    </span>
                  ) : null}
                  <span className="mk-links-btn-text">{l.title}</span>
                  {theme.button.arrow ? (
                    <span className="mk-links-btn-arrow" aria-hidden="true">
                      {l.featured ? "✦" : "→"}
                    </span>
                  ) : null}
                </a>
              ))
            )}
          </nav>
        ) : null}

        {preview && !extras ? (
          <div className="lk-auto-note" style={delay()}>
            Debajo de tus botones se agregan solas: la suscripción a la carta y a Edición Corpo (con el spoiler de la
            próxima carta), tu última nota, lo más leído del mes, "¿Por dónde empiezo?", tus últimos recursos y tu canal
            de YouTube.
          </div>
        ) : null}

        {extras ? (
          <>
            <div style={delay()}>
              <BioSubscribe
                nextCarta={extras.nextCarta}
                nextStep={
                  free[0] ? { ...free[0], href: bioHref(`/recursos/${free[0].slug}`, "post-suscripcion") } : null
                }
                preview={preview}
              />
            </div>

            {post ? (
              <section style={delay()}>
                <SectionHead
                  eyebrow="edición corpo"
                  title="Mi última nota"
                  action={
                    <a
                      className="lk-sec-more"
                      href={go(bioHref("/blog", "blog"))}
                      data-mk-utm=""
                      data-bio-sec="nota"
                      data-bio-item="todas"
                    >
                      Todas →
                    </a>
                  }
                />
                <a
                  className="lk-note"
                  href={go(bioHref(`/blog/${post.slug}`, "nota"))}
                  data-mk-utm=""
                  data-bio-sec="nota"
                  data-bio-item={post.slug}
                >
                  {post.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="lk-note-cover" src={post.cover} alt="" loading="lazy" />
                  ) : null}
                  <span className="lk-note-body">
                    {post.date ? <span className="lk-note-date">{noteDate(post.date)}</span> : null}
                    <span className="lk-note-title">{post.title}</span>
                    {post.excerpt ? <span className="lk-note-excerpt">{post.excerpt}</span> : null}
                    <span className="lk-note-cta">Leer la nota →</span>
                  </span>
                </a>
              </section>
            ) : null}

            {top.length > 0 ? (
              <section style={delay()}>
                <SectionHead eyebrow="lo que más se lee" title="Lo más leído" />
                <ol className="lk-top">
                  {top.map((p, n) => (
                    <li key={p.slug}>
                      <a
                        className="lk-top-item"
                        href={go(bioHref(`/blog/${p.slug}`, "mas-leido"))}
                        data-mk-utm=""
                        data-bio-sec="mas-leido"
                        data-bio-item={p.slug}
                      >
                        <span className="lk-top-n" aria-hidden="true">
                          {n + 1}
                        </span>
                        <span className="lk-top-title">{p.title}</span>
                        <span className="lk-top-arrow" aria-hidden="true">
                          →
                        </span>
                      </a>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}

            {start.length > 0 ? (
              <section style={delay()}>
                <BioStart paths={start} preview={preview} />
              </section>
            ) : null}

            {free.length > 0 ? (
              <section style={delay()}>
                <SectionHead eyebrow="para descargar" title="Recursos gratis" />
                <div className="lk-res-list">
                  {free.map((r) => (
                    <a
                      key={r.slug}
                      className="lk-res"
                      href={go(bioHref(`/recursos/${r.slug}`, "recurso-gratis"))}
                      data-mk-utm=""
                      data-bio-sec="recurso-gratis"
                      data-bio-item={r.slug}
                    >
                      <span className="lk-res-swatch" style={{ background: r.color }} aria-hidden="true">
                        <LinkIcon id="gift" size={18} />
                      </span>
                      <span className="lk-res-body">
                        <span className="lk-res-title">{r.title}</span>
                        {r.type || r.pages ? (
                          <span className="lk-res-meta">{[r.type, r.pages].filter(Boolean).join(" · ")}</span>
                        ) : null}
                      </span>
                      <span className="lk-res-tag">Gratis</span>
                    </a>
                  ))}
                </div>
              </section>
            ) : null}

            {paid.length > 0 ? (
              <section style={delay()}>
                <SectionHead
                  eyebrow="para ir más a fondo"
                  title="Guías completas"
                  action={
                    <a
                      className="lk-sec-more"
                      href={go(bioHref("/recursos", "recursos"))}
                      data-mk-utm=""
                      data-bio-sec="guia-paga"
                      data-bio-item="todas"
                    >
                      Ver todo →
                    </a>
                  }
                />
                <div className="lk-paid-grid">
                  {paid.map((r) => {
                    const cover = getPaidCover(r.slug);
                    return (
                      <a
                        key={r.slug}
                        className="lk-paid"
                        href={go(bioHref(`/recursos/${r.slug}`, "recurso-pago"))}
                        data-mk-utm=""
                        data-bio-sec="guia-paga"
                        data-bio-item={r.slug}
                      >
                        <span className="lk-paid-cover" aria-hidden="true">
                          {cover ? (
                            <img src={cover.src} alt="" loading="lazy" decoding="async" />
                          ) : (
                            <span className="lk-paid-swatch" style={{ background: r.color }}>
                              <LinkIcon id="book" size={26} />
                            </span>
                          )}
                        </span>
                        <span className="lk-paid-body">
                          <span className="lk-paid-title">{r.title}</span>
                          <span className="lk-paid-cta">Ver guía →</span>
                        </span>
                      </a>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {ytUrl || yt.videos.length > 0 ? (
              <section style={delay()}>
                <SectionHead
                  eyebrow="en video"
                  title="Mi canal de YouTube"
                  action={
                    yt.videos.length > 0 && ytUrl ? (
                      <a
                        className="lk-sec-more"
                        href={go(ytUrl)}
                        target={preview ? undefined : "_blank"}
                        rel="noopener noreferrer"
                        data-bio-sec="youtube"
                        data-bio-item="canal"
                      >
                        Ver canal →
                      </a>
                    ) : null
                  }
                />
                {yt.videos.length > 0 ? (
                  <BioVideos videos={yt.videos} preview={preview} />
                ) : (
                  <a
                    className="lk-yt"
                    href={go(ytUrl)}
                    target={preview ? undefined : "_blank"}
                    rel="noopener noreferrer"
                    data-bio-sec="youtube"
                    data-bio-item="canal"
                  >
                    <span className="lk-yt-icon" aria-hidden="true">
                      <LinkIcon id="youtube" size={22} />
                    </span>
                    <span className="lk-res-body">
                      <span className="lk-res-title">Se vienen videos</span>
                      <span className="lk-res-meta">
                        Suscribite al canal y enterate primero cuando suba el primero.
                      </span>
                    </span>
                    <span className="lk-res-tag">Suscribirme</span>
                  </a>
                )}
              </section>
            ) : null}
          </>
        ) : null}

        {theme.socials.position === "bottom" && socialRow ? (
          <div className="lk-socials-block" style={delay()}>
            {extras ? <p className="lk-eyebrow">seguime en</p> : null}
            {socialRow}
          </div>
        ) : null}

        {page?.footer || theme.extras.showSiteLink ? (
          <footer className="mk-links-foot" style={delay()}>
            {page?.footer ? <p>{page.footer}</p> : null}
            {theme.extras.showSiteLink ? (
              <a href={go("/")} data-bio-sec="sitio">
                databymilo.me
              </a>
            ) : null}
          </footer>
        ) : null}
      </div>
    </Tag>
  );
}
