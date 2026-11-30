"use client";

import Link from "next/link";
import { Check, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { useCarrito, type PiezaGuardada } from "@/lib/guardadas";

/** «Agregar al carrito» en el detalle de la pieza: para pedir varias piezas en un solo mensaje. */
export function BotonCarrito({ pieza }: { pieza: PiezaGuardada }) {
  const carrito = useCarrito();
  const [lleno, setLleno] = useState(false);
  const enCarrito = carrito.tiene(pieza.codigo);

  if (enCarrito) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/carrito"
          className="inline-flex items-center gap-2 rounded-full border border-oro/60 px-5 py-2.5 text-sm font-semibold text-oro transition hover:bg-oro/10"
        >
          <Check size={18} aria-hidden="true" /> En tu carrito · Ver pedido
        </Link>
        <button type="button" onClick={() => carrito.quitar(pieza.codigo)} className="text-xs text-humo underline hover:text-marfil">
          Quitar
        </button>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setLleno(!carrito.agregar(pieza))}
        className="inline-flex items-center gap-2 rounded-full border border-oro/60 px-5 py-2.5 text-sm font-semibold text-oro transition hover:bg-oro/10"
      >
        <ShoppingBag size={18} aria-hidden="true" /> Agregar al carrito
      </button>
      {lleno && (
        <p role="status" className="mt-2 text-xs text-humo">
          Tu carrito ya tiene {carrito.maximo} piezas, el máximo por pedido.{" "}
          <Link href="/carrito" className="text-oro underline">
            Hacer el pedido
          </Link>
        </p>
      )}
    </div>
  );
}
