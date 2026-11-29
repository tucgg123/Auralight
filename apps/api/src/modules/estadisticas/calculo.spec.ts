import { calcularEstadisticas, mesColombia, rangoDelPeriodo, type VentaParaEstadisticas } from "./calculo";

const inventario = { disponibles: 3, valorDisponible: 90_000, reservadas: 1, ocultas: 0 };
const AHORA = new Date("2026-11-20T15:00:00Z");

function venta(fecha: string, precioFinal: number, extra: Partial<VentaParaEstadisticas> = {}): VentaParaEstadisticas {
  return {
    fecha: new Date(fecha),
    precioFinal,
    canal: "WHATSAPP",
    producto: {
      precio: precioFinal,
      creadoEn: new Date(new Date(fecha).getTime() - 10 * 86_400_000),
      publico: "UNISEX",
      categoria: { slug: "anillos", nombre: "Anillos" },
    },
    feria: null,
    ...extra,
  };
}

describe("mesColombia", () => {
  it("una venta a las 8 p. m. del 31 de octubre en Bogotá cuenta para octubre", () => {
    expect(mesColombia(new Date("2026-11-01T01:00:00Z"))).toBe("2026-10");
  });
});

describe("rangoDelPeriodo", () => {
  it("«este mes» empieza el 1 a medianoche de Colombia y se compara con el mes anterior", () => {
    const r = rangoDelPeriodo("mes", AHORA);
    expect(r.desde?.toISOString()).toBe("2026-11-01T05:00:00.000Z");
    expect(r.anterior?.desde.toISOString()).toBe("2026-10-01T05:00:00.000Z");
  });

  it("«todo» no tiene periodo anterior", () => {
    expect(rangoDelPeriodo("todo", AHORA)).toEqual({ desde: null, anterior: null });
  });
});

describe("calcularEstadisticas", () => {
  const ventas = [
    venta("2025-08-10T15:00:00Z", 99_000), // fuera de la gráfica de 12 meses
    venta("2026-10-05T15:00:00Z", 20_000),
    venta("2026-11-02T15:00:00Z", 30_000, { canal: "FERIA", feria: { id: "f1", nombre: "Feria Mayo", fecha: new Date("2026-11-02") } }),
    venta("2026-11-10T15:00:00Z", 40_000, {
      canal: "INSTAGRAM",
      producto: { precio: 50_000, creadoEn: new Date("2026-11-08T15:00:00Z"), publico: "MUJER", categoria: { slug: "collares", nombre: "Collares" } },
    }),
  ];

  const r = calcularEstadisticas(ventas, inventario, "mes", AHORA);

  it("suma solo las ventas del periodo", () => {
    expect(r.resumen).toMatchObject({ ingresos: 70_000, piezas: 2, ticketPromedio: 35_000 });
  });

  it("calcula los descuentos frente al precio publicado", () => {
    expect(r.resumen.descuentos).toBe(10_000);
  });

  it("da la mediana de días entre publicar y vender", () => {
    expect(r.resumen.diasParaVender).toBe(6); // 10 y 2 días
  });

  it("compara con el periodo anterior", () => {
    expect(r.anterior).toEqual({ ingresos: 20_000, piezas: 1 });
  });

  it("arma 12 meses con ceros donde no hubo ventas", () => {
    expect(r.porMes).toHaveLength(12);
    expect(r.porMes[0].mes).toBe("2025-12");
    expect(r.porMes.at(-1)).toEqual({ mes: "2026-11", ingresos: 70_000, piezas: 2 });
    expect(r.porMes.find((m) => m.mes === "2026-01")).toEqual({ mes: "2026-01", ingresos: 0, piezas: 0 });
  });

  it("agrupa por canal, categoría, público y feria, de mayor a menor", () => {
    expect(r.porCanal.map((c) => c.canal)).toEqual(["INSTAGRAM", "FERIA"]);
    expect(r.porCategoria.map((c) => c.slug)).toEqual(["collares", "anillos"]);
    expect(r.porPublico).toEqual([
      { publico: "MUJER", ingresos: 40_000, piezas: 1 },
      { publico: "UNISEX", ingresos: 30_000, piezas: 1 },
    ]);
    expect(r.porFeria).toEqual([{ id: "f1", nombre: "Feria Mayo", fecha: "2026-11-02", ingresos: 30_000, piezas: 1 }]);
  });

  it("«todo» incluye todas las ventas", () => {
    const t = calcularEstadisticas(ventas, inventario, "todo", AHORA);
    expect(t.resumen.ingresos).toBe(189_000);
    expect(t.anterior).toBeNull();
  });

  it("sin ventas no divide por cero", () => {
    const vacio = calcularEstadisticas([], inventario, "mes", AHORA);
    expect(vacio.resumen).toEqual({ ingresos: 0, piezas: 0, ticketPromedio: 0, descuentos: 0, diasParaVender: null });
  });
});
