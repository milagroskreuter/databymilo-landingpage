import { getBioPage, DEFAULT_PAGE } from "@/lib/marketing/links/data";
import { getBioExtras, EMPTY_EXTRAS } from "@/lib/marketing/links/extras";
import BioTracker from "./BioTracker";
import BioView from "./BioView";
import "./links.css";

// Página de links de la bio (reemplaza Linktree). Se administra en
// /administracion-general/marketing/links y se refresca sola al guardar.
// Lo automático (última nota, próxima carta, recursos, YouTube) se actualiza cada 5 minutos.
export const revalidate = 300;

export const metadata = {
  title: "Links",
  description: "La carta del domingo, Edición Corpo, guías, recursos gratis y videos de Data by Milo, todo en un lugar.",
  alternates: { canonical: "https://databymilo.me/links" },
  // Página para la bio de las redes: no compite en buscadores con la home.
  robots: { index: false, follow: true },
  openGraph: {
    title: "Links | Data by Milo",
    description: "Guías, recursos gratis y la carta del domingo, todo en un lugar.",
    url: "https://databymilo.me/links",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Data by Milo" }],
  },
};

// La barra superior, la franja del newsletter y el popup del sitio no tienen
// sentido en una página de links: se ocultan solo acá.
const HIDE_SITE_CHROME = `
body:has(.mk-links-page){padding-top:0!important}
body:has(.mk-links-page) .topbar,
body:has(.mk-links-page) .newsletter-bar,
body:has(.mk-links-page) div:has(> [aria-labelledby="newsletter-popup-title"]){display:none!important}
`;

async function loadPage() {
  try {
    return await getBioPage();
  } catch (err) {
    console.error("links page error:", err.message);
    return { page: DEFAULT_PAGE, links: [] };
  }
}

async function loadExtras() {
  try {
    return await getBioExtras();
  } catch (err) {
    console.error("links extras error:", err.message);
    return EMPTY_EXTRAS;
  }
}

export default async function LinksPage() {
  const [{ page, links }, extras] = await Promise.all([loadPage(), loadExtras()]);
  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          // El color del fondo también en el body, para que no aparezca crema al estirar la página.
          __html: `${HIDE_SITE_CHROME}body:has(.mk-links-page){background:${page.theme?.bg?.color || "#fdf5ec"}}`,
        }}
      />
      <BioView page={page} links={links} extras={extras} />
      <BioTracker />
    </>
  );
}
