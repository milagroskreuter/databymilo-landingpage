import { LinkIcon } from "@/lib/marketing/links/icons";
import { BIO_SOCIALS } from "@/lib/marketing/links/shared";
import { normalizeTheme, themeClasses, themeVars } from "@/lib/marketing/links/theme";
import { LINKS_FONT_VARS } from "@/lib/marketing/links/fonts";

// Dibujo de la página /links. Lo usan la página pública y la vista previa en vivo
// del admin (preview = true: los links no navegan).
export default function BioView({ page, links, preview = false, as: Tag = "main" }) {
  const theme = normalizeTheme(page?.theme);
  const socials = BIO_SOCIALS.filter((s) => page?.socials?.[s.id]).map((s) => ({
    ...s,
    href: s.id === "email" ? `mailto:${page.socials.email}` : page.socials[s.id],
  }));
  const showPhoto = page?.photo_url && theme.profile.photoShape !== "hidden";

  const socialRow =
    socials.length > 0 ? (
      <div className="mk-links-socials">
        {socials.map((s) => (
          <a
            key={s.id}
            href={preview ? undefined : s.href}
            target={preview || s.id === "email" ? undefined : "_blank"}
            rel={preview ? undefined : "noopener noreferrer"}
            aria-label={s.label}
            title={s.label}
            className="mk-links-social"
          >
            <LinkIcon id={s.id} size={18} />
          </a>
        ))}
      </div>
    ) : null;

  let i = 0;
  const delay = () => ({ "--lk-i": i++ });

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

        <nav className="mk-links-list" aria-label="Links">
          {links.length === 0 ? (
            <a className="mk-links-btn" href={preview ? undefined : "/"} style={delay()}>
              <span className="mk-links-btn-text">{preview ? "Tus botones van a aparecer acá" : "Ir a databymilo.me"}</span>
              {theme.button.arrow ? <span className="mk-links-btn-arrow" aria-hidden="true">→</span> : null}
            </a>
          ) : (
            links.map((l) => (
              <a
                key={l.id}
                href={preview ? undefined : `/go/${l.slug}?via=bio`}
                data-mk-bio={preview ? undefined : ""}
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

        {theme.socials.position === "bottom" && socialRow ? <div style={delay()}>{socialRow}</div> : null}

        {page?.footer || theme.extras.showSiteLink ? (
          <footer className="mk-links-foot" style={delay()}>
            {page?.footer ? <p>{page.footer}</p> : null}
            {theme.extras.showSiteLink ? <a href={preview ? undefined : "/"}>databymilo.me</a> : null}
          </footer>
        ) : null}
      </div>
    </Tag>
  );
}
