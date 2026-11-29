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
    "- Si la foto no muestra una joya o accesorio, devuelve categoria vacía y explícalo en la descripción.",
  ].join("\n");
}

/** Esquema que Gemini debe respetar (structured output). */
export function esquemaRespuesta(categorias: CategoriaParaIa[]) {
  return {
    type: "OBJECT",
    properties: {
      nombre: { type: "STRING" },
      categoria: { type: "STRING", enum: [...categorias.map((c) => c.slug), ""] },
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
