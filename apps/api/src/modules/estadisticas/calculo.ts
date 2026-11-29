/**
 * Cálculo de las estadísticas de ventas. Es una función pura (sin base de datos)
 * para poder probarla con datos fijos. Las fechas se agrupan en hora de Colombia (UTC-5).
 */

export type Canal = "WEB" | "FERIA" | "WHATSAPP" | "INSTAGRAM" | "OTRO";

export interface VentaParaEstadisticas {
  fecha: Date;
  precioFinal: number;
  canal: Canal;
  producto: {
    precio: number;
    creadoEn: Date;
    publico: "HOMBRE" | "MUJER" | "UNISEX";
    categoria: { slug: string; nombre: string };
  };
  feria: { id: string; nombre: string; fecha: Date } | null;
}

export interface Inventario {
  disponibles: number;
  valorDisponible: number;
  reservadas: number;
  ocultas: number;
}

/** Periodos que ofrece el panel. "todo" no tiene periodo anterior para comparar. */
export const PERIODOS = ["mes", "3meses", "anio", "todo"] as const;
export type Periodo = (typeof PERIODOS)[number];

const DESFASE_COLOMBIA_MS = 5 * 3600_000;
const DIA_MS = 86_400_000;
const MESES_EN_GRAFICA = 12;

interface Grupo {
  ingresos: number;
  piezas: number;
}

/** "2026-11" en hora de Colombia. */
export const mesColombia = (d: Date) => new Date(d.getTime() - DESFASE_COLOMBIA_MS).toISOString().slice(0, 7);

/** Inicio (en UTC) del mes de Colombia que empieza `atras` meses antes del mes de `ahora`. */
function inicioDeMes(ahora: Date, atras: number) {
  const local = new Date(ahora.getTime() - DESFASE_COLOMBIA_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - atras, 1) + DESFASE_COLOMBIA_MS);
}

/** Rango del periodo y del periodo anterior del mismo largo (para comparar). */
export function rangoDelPeriodo(periodo: Periodo, ahora: Date) {
  const meses = { mes: 1, "3meses": 3, anio: 12, todo: null }[periodo];
  if (meses === null) return { desde: null, anterior: null };
  return {
    desde: inicioDeMes(ahora, meses - 1),
    anterior: { desde: inicioDeMes(ahora, 2 * meses - 1), hasta: inicioDeMes(ahora, meses - 1) },
  };
}

function agrupar<T>(ventas: VentaParaEstadisticas[], clave: (v: VentaParaEstadisticas) => string | null, info: (v: VentaParaEstadisticas) => T) {
  const mapa = new Map<string, Grupo & T>();
  for (const v of ventas) {
    const k = clave(v);
    if (k === null) continue;
    const g = mapa.get(k) ?? { ...info(v), ingresos: 0, piezas: 0 };
    g.ingresos += v.precioFinal;
    g.piezas += 1;
    mapa.set(k, g);
  }
  return [...mapa.values()].sort((a, b) => b.ingresos - a.ingresos || b.piezas - a.piezas);
}

const resumir = (ventas: VentaParaEstadisticas[]) => {
  const ingresos = ventas.reduce((s, v) => s + v.precioFinal, 0);
  return { ingresos, piezas: ventas.length };
};

export function calcularEstadisticas(
  todas: VentaParaEstadisticas[],
  inventario: Inventario,
  periodo: Periodo,
  ahora = new Date(),
) {
  const { desde, anterior } = rangoDelPeriodo(periodo, ahora);
  const ventas = desde ? todas.filter((v) => v.fecha >= desde) : todas;
  const previas = anterior ? todas.filter((v) => v.fecha >= anterior.desde && v.fecha < anterior.hasta) : null;

  const { ingresos, piezas } = resumir(ventas);
  const precioLista = ventas.reduce((s, v) => s + v.producto.precio, 0);
  const dias = ventas.map((v) => Math.max(0, (v.fecha.getTime() - v.producto.creadoEn.getTime()) / DIA_MS));

  // Serie de los últimos 12 meses (siempre, para ver la tendencia), con ceros en los meses sin ventas.
  const meses = Array.from({ length: MESES_EN_GRAFICA }, (_, i) => mesColombia(inicioDeMes(ahora, MESES_EN_GRAFICA - 1 - i)));
  const porMesMapa = new Map(meses.map((m) => [m, { mes: m, ingresos: 0, piezas: 0 }]));
  for (const v of todas) {
    const g = porMesMapa.get(mesColombia(v.fecha));
    if (g) {
      g.ingresos += v.precioFinal;
      g.piezas += 1;
    }
  }

  return {
    periodo,
    desde: desde?.toISOString() ?? null,
    resumen: {
      ingresos,
      piezas,
      ticketPromedio: piezas ? Math.round(ingresos / piezas) : 0,
      /** Lo que se rebajó frente al precio publicado (positivo = se vendió más barato). */
      descuentos: precioLista - ingresos,
      /** Días que pasan, en mediana, entre publicar una pieza y venderla. */
      diasParaVender: dias.length ? Math.round(mediana(dias)) : null,
    },
    anterior: previas ? resumir(previas) : null,
    porMes: [...porMesMapa.values()],
    porCanal: agrupar(ventas, (v) => v.canal, (v) => ({ canal: v.canal })),
    porCategoria: agrupar(ventas, (v) => v.producto.categoria.slug, (v) => ({ ...v.producto.categoria })),
    porPublico: agrupar(ventas, (v) => v.producto.publico, (v) => ({ publico: v.producto.publico })),
    porFeria: agrupar(
      ventas,
      (v) => v.feria?.id ?? null,
      (v) => ({ id: v.feria!.id, nombre: v.feria!.nombre, fecha: v.feria!.fecha.toISOString().slice(0, 10) }),
    ),
    inventario,
  };
}

function mediana(valores: number[]) {
  const o = [...valores].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}
