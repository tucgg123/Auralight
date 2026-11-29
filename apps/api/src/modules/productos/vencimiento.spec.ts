import { condicionEstados, reservaVencida } from "./productos.repository";

describe("vencimiento perezoso de reservas", () => {
  const ahora = new Date("2026-11-29T17:00:00Z");

  it("una pieza reservada cuyo tiempo pasó cuenta como vencida", () => {
    expect(reservaVencida({ estado: "RESERVADA", reservadoHasta: new Date("2026-11-29T16:59:00Z") }, ahora)).toBe(true);
    expect(reservaVencida({ estado: "RESERVADA", reservadoHasta: new Date("2026-11-29T17:30:00Z") }, ahora)).toBe(false);
  });

  it("una reserva confirmada (sin fecha) nunca vence", () => {
    expect(reservaVencida({ estado: "RESERVADA", reservadoHasta: null }, ahora)).toBe(false);
  });

  it("filtrar por DISPONIBLE incluye las reservadas vencidas", () => {
    expect(condicionEstados(["DISPONIBLE"], ahora)).toEqual({
      OR: [{ estado: "DISPONIBLE" }, { estado: "RESERVADA", reservadoHasta: { lt: ahora } }],
    });
  });

  it("filtrar por RESERVADA excluye las vencidas", () => {
    expect(condicionEstados(["RESERVADA"], ahora)).toEqual({
      OR: [{ estado: "RESERVADA", OR: [{ reservadoHasta: null }, { reservadoHasta: { gte: ahora } }] }],
    });
  });
});
