import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { FotoPieza } from "@/components/FotoPieza";
import { InsigniaEstado } from "@/components/InsigniaEstado";
import { formatearPrecio } from "@/lib/formato";
import { piezasDelPedido } from "./datos";

type Props = { params: Promise<{ codigos: string }> };

export const revalidate = 60;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const piezas = await piezasDelPedido((await params).codigos);
  if (piezas.length === 0) return { title: "Pedido no encontrado", robots: { index: false } };
  const total = piezas.reduce((s, p) => s + p.precio, 0);
  const titulo = `Pedido de ${piezas.length} ${piezas.length === 1 ? "pieza" : "piezas"} · ${formatearPrecio(total)}`;
  const descripcion = piezas.map((p) => `#${p.codigo} ${p.nombre}`).join(" · ");
  return {
    title: titulo,
    description: descripcion,
    robots: { index: false },
    openGraph: { title: titulo, description: descripcion, type: "website" },
    twitter: { card: "summary_large_image", title: titulo, description: descripcion },
  };
}

/**
 * Página del pedido: la que se abre desde el enlace del mensaje de WhatsApp.
 * Muestra la foto, el código y el precio de cada pieza pedida, para que la tienda vea
 * de un vistazo qué quiere el cliente.
 */
export default async function PaginaPedido({ params }: Props) {
  const piezas = await piezasDelPedido((await params).codigos);
  if (piezas.length === 0) notFound();
  const total = piezas.reduce((s, p) => s + p.precio, 0);

  return (
    <div className="mx-auto max-w-4xl px-4 pt-10">
      <h1 className="font-display text-3xl text-marfil sm:text-4xl">
        Pedido de {piezas.length} {piezas.length === 1 ? "pieza" : "piezas"}
      </h1>
      <p className="mt-2 text-sm text-humo">
        Total: <span className="font-display text-lg text-oro">{formatearPrecio(total)}</span>
      </p>

      <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {piezas.map((p) => {
          const vendida = p.estado === "VENDIDA";
          return (
            <li key={p.codigo}>
              <Link
                href={`/pieza/${p.codigo}`}
                className="flex gap-4 overflow-hidden rounded-2xl border border-borde bg-carbon p-3 transition hover:border-oro/50"
              >
                <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl">
                  <FotoPieza
                    pieza={p}
                    ancho={240}
                    className={clsx("h-full w-full object-cover", vendida && "opacity-50 grayscale")}
                  />
                </div>
                <div className="flex min-w-0 flex-col justify-center">
                  <p className="font-mono text-xs text-humo">#{p.codigo}</p>
                  <p className="mt-0.5 line-clamp-2 font-medium text-marfil">{p.nombre}</p>
                  <p className="text-xs text-humo">{p.categoria.nombre}</p>
                  <p className={clsx("mt-1 font-display text-lg", vendida ? "text-humo line-through" : "text-oro")}>
                    {formatearPrecio(p.precio)}
                  </p>
                  <InsigniaEstado estado={p.estado} className="mt-1 self-start" />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
