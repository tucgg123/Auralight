"use client";

import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import clsx from "clsx";
import { useEstadosEnVivo } from "@/lib/estado-en-vivo";
import { formatearPrecio } from "@/lib/formato";
import { useCarrito, useDeseos } from "@/lib/guardadas";
import { FotoPieza } from "./FotoPieza";
import { InsigniaEstado } from "./InsigniaEstado";

/** Piezas guardadas con el corazón. Viven en este navegador, sin cuenta. */
export function ListaDeseos({ api }: { api: string | null }) {
  const deseos = useDeseos();
  const carrito = useCarrito();
  const estados = useEstadosEnVivo(
    api,
    deseos.piezas.map((p) => p.codigo),
  );

  if (!deseos.listo) return <div className="mt-8 h-40 animate-pulse rounded-2xl bg-carbon" aria-hidden="true" />;

  if (deseos.piezas.length === 0) {
    return (
      <div className="mt-8 rounded-2xl border border-borde bg-carbon p-8 text-center">
        <Heart size={32} className="mx-auto text-oro" aria-hidden="true" />
        <p className="mt-3 font-medium text-marfil">Todavía no has guardado piezas</p>
        <p className="mt-1 text-sm text-humo">Toca el corazón de una pieza para guardarla aquí y verla después.</p>
        <Link href="/catalogo" className="mt-5 inline-block text-sm text-oro hover:underline">
          Ver el catálogo →
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
      {deseos.piezas.map((p) => {
        const estado = estados[p.codigo];
        const fuera = estado === "VENDIDA" || estado === "NO_EXISTE" || estado === "OCULTA";
        const enCarrito = carrito.tiene(p.codigo);
        return (
          <div key={p.codigo} className="flex flex-col overflow-hidden rounded-2xl border border-borde bg-carbon">
            <Link href={`/pieza/${p.codigo}`} className="group relative block aspect-square overflow-hidden">
              <FotoPieza
                pieza={p}
                ancho={400}
                className={clsx("h-full w-full transition duration-500 group-hover:scale-105", fuera && "opacity-50 grayscale")}
              />
              {estado && estado !== "NO_EXISTE" && <InsigniaEstado estado={estado} className="absolute left-3 top-3" />}
            </Link>
            <div className="flex flex-1 flex-col p-4">
              <Link href={`/pieza/${p.codigo}`} className="line-clamp-1 font-medium text-marfil hover:text-oro-claro">
                {p.nombre}
              </Link>
              <p className={clsx("mt-1 font-display text-lg", fuera ? "text-humo line-through" : "text-oro")}>
                {formatearPrecio(p.precio)}
              </p>
              {fuera && <p className="text-xs text-humo">Ya no está disponible</p>}
              <div className="mt-auto flex items-center gap-2 pt-3">
                {!fuera &&
                  (enCarrito ? (
                    <Link href="/carrito" className="flex-1 text-xs font-semibold text-oro hover:underline">
                      En tu carrito
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => carrito.agregar(p)}
                      aria-label={`Agregar ${p.nombre} al carrito`}
                      disabled={carrito.lleno}
                      title={carrito.lleno ? `Tu carrito ya tiene ${carrito.maximo} piezas` : undefined}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-oro/60 px-3 py-2 text-xs font-semibold text-oro transition hover:bg-oro/10 disabled:opacity-50"
                    >
                      <ShoppingBag size={14} aria-hidden="true" /> Al carrito
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => deseos.quitar(p.codigo)}
                  aria-label={`Quitar ${p.nombre} de tu lista de deseos`}
                  className={clsx("rounded-full p-2 text-oro transition hover:text-marfil", fuera && "ml-auto")}
                >
                  <Heart size={18} aria-hidden="true" className="fill-oro" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
