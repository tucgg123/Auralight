"use client";

import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import { useCarrito, useDeseos } from "@/lib/guardadas";

function Contador({ n }: { n: number }) {
  if (n === 0) return null;
  return (
    <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-oro px-1 text-[10px] font-bold leading-none text-noche">
      {n}
    </span>
  );
}

/** Accesos a la lista de deseos y al carrito, con cuántas piezas tiene cada uno. */
export function IconosEncabezado({ alNavegar }: { alNavegar?: () => void }) {
  const carrito = useCarrito();
  const deseos = useDeseos();
  return (
    <div className="flex items-center gap-1">
      <Link
        href="/deseos"
        onClick={alNavegar}
        aria-label={`Lista de deseos${deseos.piezas.length ? ` (${deseos.piezas.length})` : ""}`}
        className="relative rounded-md p-2 text-marfil/85 transition hover:text-oro"
      >
        <Heart size={22} aria-hidden="true" />
        <Contador n={deseos.piezas.length} />
      </Link>
      <Link
        href="/carrito"
        onClick={alNavegar}
        aria-label={`Carrito${carrito.piezas.length ? ` (${carrito.piezas.length})` : ""}`}
        className="relative rounded-md p-2 text-marfil/85 transition hover:text-oro"
      >
        <ShoppingBag size={22} aria-hidden="true" />
        <Contador n={carrito.piezas.length} />
      </Link>
    </div>
  );
}
