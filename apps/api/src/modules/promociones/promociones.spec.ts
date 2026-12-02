import { comboVigente } from "./promociones.service";

describe("comboVigente", () => {
  it("se puede pedir si todas las piezas están disponibles o apartadas", () => {
    expect(comboVigente(["DISPONIBLE", "RESERVADA"])).toBe(true);
  });

  it("deja de verse en cuanto una de sus piezas se vende u oculta", () => {
    expect(comboVigente(["DISPONIBLE", "VENDIDA"])).toBe(false);
    expect(comboVigente(["OCULTA", "DISPONIBLE"])).toBe(false);
  });

  it("una promo sin piezas siempre está vigente", () => {
    expect(comboVigente([])).toBe(true);
  });
});
