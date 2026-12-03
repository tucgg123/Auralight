import { construirPrompt, esquemaRespuesta, explicarErrorGemini, limpiarSugerencia } from "./sugerencia";

const categorias = [
  { slug: "anillos", nombre: "Anillos" },
  { slug: "collares", nombre: "Collares" },
];

describe("sugerencia con IA", () => {
  it("el prompt y el esquema solo ofrecen las categorías que existen", () => {
    expect(construirPrompt(categorias, ["Plata 925"])).toContain("anillos (Anillos)");
    expect(esquemaRespuesta(categorias).properties.categoria.enum).toEqual(["anillos", "collares"]);
    // Un enum con "" hace que Gemini rechace toda la petición.
    expect(esquemaRespuesta(categorias).properties.categoria.enum).not.toContain("");
    expect(esquemaRespuesta([]).properties.categoria).not.toHaveProperty("enum");
  });

  it("deja pasar una respuesta correcta", () => {
    const s = limpiarSugerencia(
      { nombre: "Anillo Serpiente", categoria: "anillos", material: "Plata 925", publico: "MUJER", descripcion: "Brilla." },
      categorias,
    );
    expect(s).toEqual({ nombre: "Anillo Serpiente", categoria: "anillos", material: "Plata 925", publico: "MUJER", descripcion: "Brilla." });
  });

  it("descarta categorías inventadas y públicos inválidos", () => {
    const s = limpiarSugerencia({ nombre: "X", categoria: "tobilleras", publico: "NIÑOS" }, categorias);
    expect(s.categoria).toBeNull();
    expect(s.publico).toBe("UNISEX");
    expect(s.material).toBe("");
  });

  it("acepta la categoría por nombre y recorta textos largos", () => {
    const s = limpiarSugerencia({ categoria: "Collares", nombre: "a".repeat(200), descripcion: "  muchas \n  líneas  " }, categorias);
    expect(s.categoria).toBe("collares");
    expect(s.nombre).toHaveLength(80);
    expect(s.descripcion).toBe("muchas líneas");
  });

  it("no se cae con basura", () => {
    expect(limpiarSugerencia(null, categorias).publico).toBe("UNISEX");
  });

  it("explica los errores de configuración de Gemini en palabras simples", () => {
    expect(explicarErrorGemini(400, '{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}', "m")).toMatch(/GEMINI_API_KEY/);
    expect(explicarErrorGemini(403, "PERMISSION_DENIED", "m")).toMatch(/clave/);
    expect(explicarErrorGemini(404, "not found", "gemini-viejo")).toMatch(/gemini-viejo/);
    expect(explicarErrorGemini(400, "Invalid JSON payload", "m")).toBeNull();
  });
});
