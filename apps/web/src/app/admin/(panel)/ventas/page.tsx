import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { nombresCanal } from "@/lib/admin/canales";
import { apiAdmin, type Canal, type FeriaAdmin, type ResumenVentas, type VentaAdmin } from "@/lib/admin/api";
import { formatearFecha, formatearPrecio } from "@/lib/formato";

export const metadata: Metadata = { title: "Ventas" };

type Props = { searchParams: Promise<{ canal?: string; feria?: string; periodo?: string }> };

const periodos = [
  { valor: "", texto: "Todo" },
  { valor: "mes", texto: "Este mes" },
  { valor: "hoy", texto: "Hoy" },
] as const;

const piezas = (n: number) => (n === 1 ? "1 pieza" : `${n} piezas`);

export default async function Ventas({ searchParams }: Props) {
  const { canal = "", feria = "", periodo = "" } = await searchParams;
  const hoy = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);

  const filtro = new URLSearchParams();
  if (canal in nombresCanal) filtro.set("canal", canal);
  if (/^[0-9a-f-]{36}$/i.test(feria)) filtro.set("feriaId", feria);
  if (periodo === "hoy") filtro.set("desde", hoy);
  if (periodo === "mes") filtro.set("desde", `${hoy.slice(0, 7)}-01`);
  const q = filtro.toString() ? `?${filtro}` : "";

  const [ventas, resumen, ferias] = await Promise.all([
    apiAdmin<VentaAdmin[]>(`/admin/ventas${q}`),
    apiAdmin<ResumenVentas>(`/admin/ventas/resumen${q}`),
    apiAdmin<FeriaAdmin[]>("/admin/ferias"),
  ]);
  const feriaActual = ferias.find((f) => f.id === feria);

  /** Enlace que cambia un filtro y conserva los demás. */
  const enlace = (cambio: Partial<Record<"canal" | "feria" | "periodo", string>>) => {
    const p = new URLSearchParams();
    const v = { canal, feria, periodo, ...cambio };
    if (v.feria) v.canal = "";
    for (const [k, valor] of Object.entries(v)) if (valor) p.set(k, valor);
    const s = p.toString();
    return s ? `/admin/ventas?${s}` : "/admin/ventas";
  };
  const chip = (activo: boolean) =>
    clsx(
      "shrink-0 rounded-full border px-3.5 py-1.5 text-sm",
      activo ? "border-oro bg-oro text-noche" : "border-borde text-marfil/85 hover:border-oro/60",
    );

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="font-display text-2xl text-marfil">Ventas</h1>

      <div className="space-y-2">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {periodos.map((p) => (
            <Link key={p.valor} href={enlace({ periodo: p.valor })} className={chip(periodo === p.valor)}>
              {p.texto}
            </Link>
          ))}
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <Link href={enlace({ canal: "", feria: "" })} className={chip(!canal && !feria)}>
            Todos los canales
          </Link>
          {(Object.keys(nombresCanal) as Canal[]).map((c) => (
            <Link key={c} href={enlace({ canal: c, feria: "" })} className={chip(canal === c && !feria)}>
              {nombresCanal[c]}
            </Link>
          ))}
        </div>
        {ferias.length > 0 && (
          <form className="flex items-center gap-2" action="/admin/ventas">
            {periodo && <input type="hidden" name="periodo" value={periodo} />}
            <label htmlFor="feria" className="text-sm text-humo">
              Feria
            </label>
            <select
              id="feria"
              name="feria"
              defaultValue={feria}
              className="min-w-0 flex-1 rounded-xl border border-borde bg-carbon px-3 py-2 text-sm text-marfil"
            >
              <option value="">Todas</option>
              {ferias.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nombre} · {f.fecha.slice(0, 10)}
                </option>
              ))}
            </select>
            <button type="submit" className="rounded-full border border-borde px-3.5 py-2 text-sm text-marfil hover:border-oro/60">
              Ver
            </button>
          </form>
        )}
      </div>

      <div className="rounded-2xl border border-borde bg-carbon/60 p-4">
        <p className="text-xs text-humo">
          {feriaActual ? feriaActual.nombre : canal in nombresCanal ? nombresCanal[canal as Canal] : "Total"}
          {periodo === "hoy" ? " · hoy" : periodo === "mes" ? " · este mes" : ""}
        </p>
        <p className="mt-1 font-display text-3xl text-oro">{formatearPrecio(resumen.total)}</p>
        <p className="text-xs text-humo">{piezas(resumen.cantidad)}</p>
        {!canal && !feria && resumen.porCanal.length > 1 && (
          <ul className="mt-4 space-y-2">
            {resumen.porCanal.map((g) => (
              <li key={g.canal}>
                <div className="flex justify-between text-sm">
                  <span className="text-marfil/90">{nombresCanal[g.canal]}</span>
                  <span className="text-humo">
                    {formatearPrecio(g.total)} · {piezas(g.cantidad)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-grafito">
                  <div
                    className="h-full rounded-full bg-oro"
                    style={{ width: `${resumen.total ? Math.max(2, (g.total / resumen.total) * 100) : 0}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {ventas.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-borde p-8 text-center text-sm text-humo">
          {q ? "No hay ventas con estos filtros." : "Aún no hay ventas. Se registran desde la página de cada pieza con «Marcar como vendida»."}
        </p>
      ) : (
        <ul className="divide-y divide-borde rounded-2xl border border-borde bg-carbon/60">
          {ventas.map((v) => (
            <li key={v.id}>
              <Link href={`/admin/piezas/${v.producto.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-grafito/50">
                <div className="min-w-0">
                  <p className="truncate text-marfil">
                    <span className="font-mono text-xs text-humo">#{v.producto.codigo}</span> {v.producto.nombre}
                  </p>
                  <p className="text-xs text-humo">
                    {formatearFecha(v.fecha)} · {nombresCanal[v.canal]}
                    {v.feria ? ` · ${v.feria.nombre}` : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-oro">{formatearPrecio(v.precioFinal)}</p>
                  {v.precioFinal !== v.producto.precio && (
                    <p className="text-xs text-humo line-through">{formatearPrecio(v.producto.precio)}</p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {ventas.length < resumen.cantidad && (
        <p className="text-center text-xs text-humo">
          Se muestran las {ventas.length} más recientes de {resumen.cantidad}.
        </p>
      )}
    </div>
  );
}
