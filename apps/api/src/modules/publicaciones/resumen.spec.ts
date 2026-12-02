import { resumenDe } from "./publicaciones.service";

describe("resumenDe", () => {
  it("deja el texto corto tal cual, en una sola línea", () => {
    expect(resumenDe("Hola.\n\nLlegaron piezas nuevas.")).toBe("Hola. Llegaron piezas nuevas.");
  });

  it("corta el texto largo en una palabra completa y agrega puntos suspensivos", () => {
    const r = resumenDe("palabra ".repeat(40), 30);
    expect(r.endsWith("palabra…")).toBe(true);
    expect(r.length).toBeLessThanOrEqual(31);
  });
});
