import type { NextConfig } from "next";

const desarrollo = process.env.NODE_ENV !== "production";

/** Origen de la API (el navegador la llama para apartar piezas y suscribirse a los avisos). */
function origenApi() {
  try {
    return process.env.API_URL ? new URL(process.env.API_URL).origin : null;
  } catch {
    return null;
  }
}

/**
 * Política de seguridad de contenido: el navegador solo carga scripts, estilos y fuentes del propio
 * sitio, fotos de Cloudinary y habla solo con la API y con Cloudinary (subida de fotos del panel).
 * 'unsafe-inline' en scripts es necesario para las páginas estáticas de Next.js (los nonces obligarían
 * a renderizar todo en cada visita y se perdería la caché).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${desarrollo ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com",
  "font-src 'self'",
  ["connect-src 'self'", origenApi(), "https://api.cloudinary.com", desarrollo ? "ws:" : null].filter(Boolean).join(" "),
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  desarrollo ? null : "upgrade-insecure-requests",
]
  .filter(Boolean)
  .join("; ");

const cabecerasSeguridad = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: cabecerasSeguridad },
      {
        // El panel no se guarda en cachés compartidas ni lo indexan los buscadores.
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        // El service worker del panel se revisa siempre, así un cambio llega en la siguiente apertura.
        source: "/admin-sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;
