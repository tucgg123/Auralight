import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { Gift, Layers } from "lucide-react";
import { FormularioPromocion, type PiezaElegible } from "@/components/admin/FormularioPromocion";
import { apiAdmin, type PiezaAdmin, type PromocionAdmin } from "@/lib/admin/api";
import { fotoCloudinary } from "@/lib/formas";
import { formatearFecha, formatearPrecio } from "@/lib/formato";

export const metadata: Metadata = { title: "Combos y promos" };

/** Por qué una promo no se está viendo en la tienda (o null si sí se ve). */
function motivoOculta(p: PromocionAdmin, hoy: string) {
  if (!p.activa) return "Pausada";
  if (p.venceEn && p.venceEn.slice(0, 10) < hoy) return "Ya venció";
  const vendida = p.piezas.find((x) => x.estado === "VENDIDA" || x.estado === "OCULTA");
  if (vendida) return `#${vendida.codigo} ya no está a la venta`;
  if (!p.vigente) return "No se ve en la tienda";
  return null;
}

export default async function Promociones() {
  const [promos, disponibles, reservadas] = await Promise.all([
    apiAdmin<PromocionAdmin[]>("/admin/promociones"),
    apiAdmin<PiezaAdmin[]>("/admin/productos?estado=DISPONIBLE"),
    apiAdmin<PiezaAdmin[]>("/admin/productos?estado=RESERVADA"),
  ]);
  const piezas: PiezaElegible[] = [...disponibles, ...reservadas].map((p) => ({
    id: p.id,
    codigo: p.codigo,
    nombre: p.nombre,
    precio: p.precio,
    estado: p.estado,
    foto: p.imagenes[0]?.url ?? null,
  }));
  const hoy = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl text-marfil">Combos y promos</h1>
        <p className="mt-1 text-sm text-humo">
          Se ven en la tienda en{" "}
          <Link href="/promos" target="_blank" className="text-oro hover:underline">
            Promos
          </Link>{" "}
          y en el inicio. Si una pieza de un combo se vende, el combo se quita solo.
        </p>
      </div>

      <details className="rounded-2xl border border-oro/40 bg-carbon/60 p-4 sm:p-6" open={promos.length === 0}>
        <summary className="cursor-pointer text-sm font-semibold text-oro">+ Nuevo combo o promo</summary>
        <div className="mt-4">
          <FormularioPromocion piezas={piezas} />
        </div>
      </details>

      <ul className="space-y-3">
        {promos.map((p) => {
          const motivo = motivoOculta(p, hoy);
          const portada = p.imagen ?? p.piezas.find((x) => x.foto)?.foto ?? null;
          return (
            <li key={p.id}>
              <details className="rounded-2xl border border-borde bg-carbon/60 p-4">
                <summary className="cursor-pointer list-none">
                  <div className="flex items-start gap-3">
                    {portada ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={fotoCloudinary(portada, 120)} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-grafito text-oro">
                        {p.tipo === "COMBO" ? <Layers size={22} /> : <Gift size={22} />}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-marfil">{p.titulo}</p>
                      <p className="mt-0.5 text-sm text-humo">
                        {p.tipo === "COMBO" ? `Combo de ${p.piezas.length} piezas` : "Promo"}
                        {p.precio !== null && <> · {formatearPrecio(p.precio)}</>}
                        {p.precioNormal !== null && p.precio !== null && p.precioNormal > p.precio && (
                          <span className="line-through"> {formatearPrecio(p.precioNormal)}</span>
                        )}
                      </p>
                      {p.venceEn && <p className="text-xs text-humo">Hasta el {formatearFecha(p.venceEn).toLowerCase()}</p>}
                    </div>
                    <span className={clsx("shrink-0 text-right text-xs", motivo ? "text-humo" : "text-pavo-claro")}>
                      {motivo ?? "En la tienda"}
                    </span>
                  </div>
                </summary>
                <div className="mt-4 border-t border-borde pt-4">
                  <FormularioPromocion promo={p} piezas={piezas} />
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
