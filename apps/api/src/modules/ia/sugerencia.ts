/**
 * Piezas puras de la sugerencia con IA: el prompt, el esquema de respuesta y la limpieza
 * de lo que devuelve Gemini. Van aparte del servicio para poder probarlas sin red.
 */

export type PublicoSugerido = "HOMBRE" | "MUJER" | "UNISEX";

export interface Sugerencia {
  nombre: string;
  categoria: string | null;
  material: string;
  publico: PublicoSugerido;
  descripcion: string;
}

export interface CategoriaParaIa {
  slug: string;
  nombre: string;
}

const PUBLICOS: PublicoSugerido[] = ["HOMBRE", "MUJER", "UNISEX"];

export const LIMITES = { nombre: 80, material: 80, descripcion: 600 } as const;

export function construirPrompt(categorias: CategoriaParaIa[], materiales: string[]) {
  return [
    "Eres el asistente de Auralight, una tienda colombiana de bisutería y joyería de piezas únicas.",
    "Mira la foto de la pieza y propón los datos para publicarla en el catálogo, en español de Colombia.",
    "",
    `Categorías posibles (usa el slug exacto): ${categorias.map((c) => `${c.slug} (${c.nombre})`).join(", ")}.`,
    `Materiales que la tienda suele usar: ${materiales.join(", ")}. Si ninguno encaja, describe el material en pocas palabras.`,
    "",
    "Reglas:",
    `- nombre: corto y evocador, máximo 6 palabras, empieza por el tipo de pieza (ej.: "Anillo Serpiente Esmeralda"). Máx. ${LIMITES.nombre} caracteres.`,
    "- publico: HOMBRE, MUJER o UNISEX según el estilo; si dudas, UNISEX.",
    "- descripcion: 2 o 3 frases cálidas y concretas (forma, color, piedras, estilo, cómo combinarla). Sin precios, sin emojis, sin inventar medidas.",
    "- Si la foto no muestra una joya o accesorio, devuelve categoria null y explícalo en la descripción.",
  ].join("\n");
}

/** Esquema que Gemini debe respetar (structured output). */
export function esquemaRespuesta(categorias: CategoriaParaIa[]) {
  return {
    type: "OBJECT",
    properties: {
      nombre: { type: "STRING" },
      // Gemini rechaza (error 400) un enum con un texto vacío: «sin categoría» va como null.
      categoria: {
        type: "STRING",
        nullable: true,
        ...(categorias.length ? { enum: categorias.map((c) => c.slug) } : {}),
      },
      material: { type: "STRING" },
      publico: { type: "STRING", enum: PUBLICOS },
      descripcion: { type: "STRING" },
    },
    required: ["nombre", "categoria", "material", "publico", "descripcion"],
    propertyOrdering: ["nombre", "categoria", "material", "publico", "descripcion"],
  };
}

const recortar = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max).trim() : "";

/**
 * Gemini casi siempre respeta el esquema, pero la respuesta llega a un formulario:
 * se valida todo igual (categoría que exista, textos con límite, público válido).
 */
/**
 * Traduce un error de Gemini a algo que el administrador entienda y sepa arreglar.
 * Devuelve null cuando no es un problema de configuración (se puede reintentar).
 */
export function explicarErrorGemini(status: number, cuerpo: string, modelo: string): string | null {
  if (/API_KEY_INVALID|API key not valid|API_KEY_EXPIRED|expired/i.test(cuerpo))
    return "La clave de Gemini (GEMINI_API_KEY) no es válida o venció. Crea una nueva en aistudio.google.com/apikey y cámbiala en Render.";
  if (status === 403 || /PERMISSION_DENIED|SERVICE_DISABLED|leaked/i.test(cuerpo))
    return "Google no deja usar esa clave de Gemini (bloqueada o sin permiso). Crea una nueva en aistudio.google.com/apikey y cámbiala en Render.";
  if (status === 404) return `El modelo de IA «${modelo}» ya no existe. Borra GEMINI_MODEL en Render para usar el de por defecto.`;
  if (/FAILED_PRECONDITION|location is not supported|User location/i.test(cuerpo))
    return "Google no ofrece la IA gratis desde el país donde corre la API. Revisa la región del servicio en Render.";
  return null;
}

export function limpiarSugerencia(crudo: unknown, categorias: CategoriaParaIa[]): Sugerencia {
  const r = (crudo && typeof crudo === "object" ? crudo : {}) as Record<string, unknown>;
  const slug = typeof r.categoria === "string" ? r.categoria.trim().toLowerCase() : "";
  const categoria = categorias.find((c) => c.slug === slug || c.nombre.toLowerCase() === slug)?.slug ?? null;
  const publico = PUBLICOS.includes(r.publico as PublicoSugerido) ? (r.publico as PublicoSugerido) : "UNISEX";
  return {
    nombre: recortar(r.nombre, LIMITES.nombre),
    categoria,
    material: recortar(r.material, LIMITES.material),
    publico,
    descripcion: recortar(r.descripcion, LIMITES.descripcion),
  };
}
