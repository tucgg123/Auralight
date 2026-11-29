import clsx from "clsx";
import { formatearPrecio } from "@/lib/formato";

/** Pesos en corto para los ejes y etiquetas: $1,2 M, $350 mil. */
export function precioCorto(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000).toLocaleString("es-CO")} mil`;
  return formatearPrecio(n);
}

const nombreMes = new Intl.DateTimeFormat("es-CO", { month: "short", timeZone: "UTC" });
const nombreMesLargo = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });
const fechaDeMes = (mes: string) => new Date(`${mes}-01T00:00:00Z`);
/** «Octubre de 2026» (solo la primera letra en mayúscula). */
const mesLargo = (mes: string) => {
  const t = nombreMesLargo.format(fechaDeMes(mes));
  return t.charAt(0).toUpperCase() + t.slice(1);
};

const piezasTexto = (n: number) => (n === 1 ? "1 pieza" : `${n} piezas`);

/** Tarjeta con un número grande. */
export function Cifra({
  titulo,
  valor,
  detalle,
  destacada,
}: {
  titulo: string;
  valor: string;
  detalle?: React.ReactNode;
  destacada?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-borde bg-carbon/60 p-4">
      <p className="text-xs text-humo">{titulo}</p>
      <p className={clsx("mt-1 font-display text-2xl", destacada ? "text-oro" : "text-marfil")}>{valor}</p>
      {detalle && <div className="mt-0.5 text-xs text-humo">{detalle}</div>}
    </div>
  );
}

/**
 * Columnas de ingresos por mes (una sola serie: no necesita leyenda).
 * Al pasar el dedo o el mouse (o al enfocar con el teclado) cada mes muestra su detalle.
 */
export function GraficaMeses({ datos }: { datos: { mes: string; ingresos: number; piezas: number }[] }) {
  const maximo = Math.max(...datos.map((d) => d.ingresos), 1);
  const mejor = datos.reduce((a, b) => (b.ingresos > a.ingresos ? b : a), datos[0]);
  const lineas = [maximo, maximo / 2];

  return (
    <figure>
      <div className="relative h-48">
        {/* Guías horizontales discretas */}
        {lineas.map((v) => (
          <div key={v} className="absolute left-12 right-0 border-t border-borde/60" style={{ bottom: `${(v / maximo) * 100}%` }}>
            <span className="absolute -left-12 -top-2 w-11 text-right text-[10px] leading-4 text-humo">{precioCorto(v)}</span>
          </div>
        ))}
        <ol className="absolute inset-y-0 left-12 right-0 flex items-end gap-1 border-b border-borde sm:gap-2">
          {datos.map((d) => {
            const alto = (d.ingresos / maximo) * 100;
            return (
              <li
                key={d.mes}
                tabIndex={0}
                aria-label={`${mesLargo(d.mes)}: ${formatearPrecio(d.ingresos)}, ${piezasTexto(d.piezas)}`}
                className="group relative flex h-full flex-1 items-end justify-center outline-none"
              >
                <div
                  className={clsx(
                    "w-full max-w-8 rounded-t transition",
                    d.ingresos ? "bg-oro/80 group-hover:bg-oro group-focus:bg-oro" : "bg-borde",
                  )}
                  style={{ height: d.ingresos ? `max(${alto}%, 4px)` : "2px" }}
                />
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-borde bg-noche px-3 py-2 text-xs shadow-lg group-hover:block group-focus:block">
                  <p className="text-humo">{mesLargo(d.mes)}</p>
                  <p className="text-marfil">{formatearPrecio(d.ingresos)}</p>
                  <p className="text-humo">{piezasTexto(d.piezas)}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <ol className="ml-12 mt-1 flex gap-1 sm:gap-2" aria-hidden="true">
        {datos.map((d, i) => (
          <li key={d.mes} className="flex-1 text-center text-[10px] capitalize text-humo">
            {/* En el celular solo se rotula un mes de cada dos */}
            <span className={clsx(i % 2 === 1 && i !== datos.length - 1 && "max-sm:invisible")}>
              {nombreMes.format(fechaDeMes(d.mes)).replace(".", "")}
            </span>
          </li>
        ))}
      </ol>
      {mejor.ingresos > 0 && (
        <figcaption className="mt-3 text-xs text-humo">
          Mejor mes: <span className="text-marfil">{mesLargo(mejor.mes)}</span> con{" "}
          {formatearPrecio(mejor.ingresos)}.
        </figcaption>
      )}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs text-humo hover:text-oro">Ver como tabla</summary>
        <table className="mt-2 w-full text-left text-xs">
          <thead className="text-humo">
            <tr>
              <th className="py-1 font-normal">Mes</th>
              <th className="py-1 text-right font-normal">Piezas</th>
              <th className="py-1 text-right font-normal">Ingresos</th>
            </tr>
          </thead>
          <tbody className="text-marfil/90">
            {datos.map((d) => (
              <tr key={d.mes} className="border-t border-borde/60">
                <td className="py-1">{mesLargo(d.mes)}</td>
                <td className="py-1 text-right">{d.piezas}</td>
                <td className="py-1 text-right">{formatearPrecio(d.ingresos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/**
 * Barras horizontales con el nombre y el valor escritos: se leen sin leyenda ni colores.
 */
export function Barras({
  filas,
  vacio = "Sin ventas en este periodo.",
}: {
  filas: { clave: string; nombre: string; detalle?: string; ingresos: number; piezas: number }[];
  vacio?: string;
}) {
  if (!filas.length) return <p className="py-4 text-sm text-humo">{vacio}</p>;
  const maximo = Math.max(...filas.map((f) => f.ingresos), 1);
  const total = filas.reduce((s, f) => s + f.ingresos, 0) || 1;
  return (
    <ul className="space-y-3">
      {filas.map((f) => (
        <li key={f.clave} title={`${f.nombre}: ${formatearPrecio(f.ingresos)} · ${piezasTexto(f.piezas)}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 flex-1 truncate text-marfil">
              {f.nombre}
              {f.detalle && <span className="ml-1.5 text-xs text-humo">{f.detalle}</span>}
            </span>
            <span className="shrink-0 tabular-nums text-marfil/90">
              {precioCorto(f.ingresos)}{" "}
              <span className="text-xs text-humo">
                · {piezasTexto(f.piezas)}
                <span className="max-sm:hidden"> · {Math.round((f.ingresos / total) * 100)}%</span>
              </span>
            </span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-grafito">
            <div className="h-2 rounded-full bg-oro/80" style={{ width: `max(${(f.ingresos / maximo) * 100}%, 4px)` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
