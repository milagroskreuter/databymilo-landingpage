// Fuentes extra para la página /links (ver FONTS en theme.js). Sin preload: cada
// una solo define su variable CSS y el navegador baja el archivo si se usa.
import { Fraunces, DM_Serif_Display, Instrument_Serif, DM_Sans, Poppins, Space_Grotesk, Syne, Space_Mono, Pacifico } from "next/font/google";

const fraunces = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], variable: "--lk-f-fraunces", display: "swap", preload: false });
const dmserif = DM_Serif_Display({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--lk-f-dmserif", display: "swap", preload: false });
const instrument = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--lk-f-instrument", display: "swap", preload: false });
const dmsans = DM_Sans({ subsets: ["latin"], style: ["normal", "italic"], variable: "--lk-f-dmsans", display: "swap", preload: false });
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "600", "700"], style: ["normal", "italic"], variable: "--lk-f-poppins", display: "swap", preload: false });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--lk-f-grotesk", display: "swap", preload: false });
const syne = Syne({ subsets: ["latin"], variable: "--lk-f-syne", display: "swap", preload: false });
const mono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], style: ["normal", "italic"], variable: "--lk-f-mono", display: "swap", preload: false });
const pacifico = Pacifico({ subsets: ["latin"], weight: "400", variable: "--lk-f-pacifico", display: "swap", preload: false });

export const LINKS_FONT_VARS = [fraunces, dmserif, instrument, dmsans, poppins, grotesk, syne, mono, pacifico]
  .map((f) => f.variable)
  .join(" ");
