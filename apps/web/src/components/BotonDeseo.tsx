"use client";

import clsx from "clsx";
import { Heart } from "lucide-react";
import { useState } from "react";
import { useDeseos, type PiezaGuardada } from "@/lib/guardadas";

/** Corazón para guardar una pieza en la lista de deseos (sin cuenta, queda en este navegador). */
export function BotonDeseo({
  pieza,
  conTexto,
  className,
}: {
  pieza: PiezaGuardada;
  /** En el detalle de la pieza se muestra «Guardar»; en las tarjetas, solo el corazón. */
  conTexto?: boolean;
  className?: string;
}) {
  const deseos = useDeseos();
  const [lleno, setLleno] = useState(false);
  const guardada = deseos.tiene(pieza.codigo);

  function alternar(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (guardada) {
      deseos.quitar(pieza.codigo);
      setLleno(false);
    } else if (!deseos.agregar(pieza)) {
      setLleno(true);
    }
  }

  const etiqueta = guardada ? `Quitar ${pieza.nombre} de tu lista de deseos` : `Guardar ${pieza.nombre} en tu lista de deseos`;

  if (conTexto) {
    return (
      <div className={className}>
        <button
          type="button"
          onClick={alternar}
          aria-pressed={guardada}
          className="inline-flex items-center gap-2 rounded-full border border-borde px-4 py-2.5 text-sm text-marfil transition hover:border-oro/60 hover:text-oro"
        >
          <Heart size={18} aria-hidden="true" className={clsx(guardada && "fill-oro text-oro")} />
          {guardada ? "Guardada en tu lista" : "Guardar para después"}
        </button>
        {lleno && (
          <p role="status" className="mt-2 text-xs text-humo">
            Tu lista ya tiene {deseos.maximo} piezas. Quita alguna para guardar esta.
          </p>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={guardada}
      aria-label={etiqueta}
      title={lleno ? `Tu lista ya tiene ${deseos.maximo} piezas` : undefined}
      className={clsx(
        "grid h-9 w-9 place-items-center rounded-full bg-noche/70 text-marfil backdrop-blur transition hover:text-oro",
        className,
      )}
    >
      <Heart size={18} aria-hidden="true" className={clsx(guardada && "fill-oro text-oro")} />
    </button>
  );
}
