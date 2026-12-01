/** @type {import('next').NextConfig} */

const CSP = [
  "default-src 'self'",
  // Next.js hydration + our JSON-LD inline script require 'unsafe-inline'.
  // Replace with nonce-based CSP if stricter policy is needed in the future.
  // 'unsafe-eval' solo en desarrollo: el refresco en caliente de Next lo necesita,
  // sin él la página no hidrata en `next dev`. En producción no se agrega.
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://va.vercel-scripts.com https://www.googletagmanager.com https://www.google-analytics.com https://connect.facebook.net`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https:",
  "font-src 'self'",
  "connect-src 'self' https://va.vercel-scripts.com https://vitals.vercel-insights.com https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com https://www.facebook.com https://connect.facebook.net",
  "media-src 'none'",
  "object-src 'none'",
  "frame-src 'self' https://www.googletagmanager.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "X-DNS-Prefetch-Control", value: "on" },
  // HSTS: 2 years, include subdomains, submit to preload list
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  { key: "Content-Security-Policy", value: CSP },
];

const nextConfig = {
  // Remove X-Powered-By: Next.js fingerprint
  poweredByHeader: false,

  // ESLint 9 + .eslintrc.json (v8 format) no son compatibles.
  // Se omite en build — correr "npx eslint ." manualmente si hace falta.
  eslint: {
    ignoreDuringBuilds: true,
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        // PDFs must be embeddable in our own preview modal — remove the framing block
        source: "/:path*.pdf",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          // Los recursos gratis se entregan por mail a cambio de sumarse a la carta:
          // que Google no muestre los PDFs sueltos en los resultados.
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
    ];
  },
};

export default nextConfig;
