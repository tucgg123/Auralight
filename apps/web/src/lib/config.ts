/**
 * URL pública del sitio. En Vercel se toma sola del dominio de producción;
 * NEXT_PUBLIC_SITE_URL permite sobrescribirla (por ejemplo, con un dominio propio).
 */
function urlDelSitio() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export const sitio = {
  nombre: "Auralight",
  lema: "Piezas únicas. Cuando se vende, no vuelve.",
  descripcion:
    "Anillos, manillas, collares y aretes únicos. Cada pieza existe una sola vez: si te gusta, pídela por WhatsApp antes de que alguien más se la lleve.",
  url: urlDelSitio(),
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP ?? "573043139986",
};

/**
 * Datos del responsable del tratamiento de datos (Ley 1581 de 2012) que salen en los términos y la
 * política de privacidad. Se configuran en Vercel sin tocar el código.
 */
export const legal = {
  /** Nombre de la persona o empresa responsable (por ejemplo, el nombre completo de la dueña o la razón social). */
  responsable: process.env.NEXT_PUBLIC_LEGAL_RESPONSABLE?.trim() || "Auralight",
  /** Cédula o NIT. Si no está, no se muestra. */
  documento: process.env.NEXT_PUBLIC_LEGAL_DOCUMENTO?.trim() || null,
  /** Ciudad y dirección de contacto. */
  domicilio: process.env.NEXT_PUBLIC_LEGAL_DOMICILIO?.trim() || "Colombia",
  /** Correo para consultas y reclamos sobre datos personales. Sin él, el canal es WhatsApp. */
  correo: process.env.NEXT_PUBLIC_LEGAL_CORREO?.trim() || null,
  /** Fecha desde la que rigen los textos legales (cámbiala si los modificas). */
  vigenteDesde: "30 de noviembre de 2026",
};
