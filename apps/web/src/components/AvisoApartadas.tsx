"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";
import { formatearHora } from "@/lib/formato";
import { useMisReservas } from "@/lib/mis-reservas";

/**
 * Recordatorio fijo abajo, en toda la tienda: «tienes piezas apartadas». Es para el cliente que
 * aparta, se distrae y sigue mirando sin mandar el WhatsApp. Solo lee el navegador (no llama a la API)
 * y desaparece solo cuando la reserva vence. No se muestra donde la reserva ya está a la vista.
 */
export function AvisoApartadas() {
  const mias = useMisReservas();
  const ruta = usePathname();
  const activas = mias.filter((r) => r.estado === "ACTIVA" && r.expiraEn);
  if (activas.length === 0 || ruta === "/carrito") return null;
  if (activas.length === 1 && ruta === `/pieza/${activas[0].codigo}`) return null;

  const primera = activas.map((r) => r.expiraEn!).sort()[0];
  const una = activas.length === 1;
  const destino = una ? `/pieza/${activas[0].codigo}` : "/carrito#apartadas";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
      <Link
        href={destino}
        className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full border border-oro/60 bg-noche/95 px-4 py-2.5 text-sm text-marfil shadow-lg backdrop-blur transition hover:border-oro"
      >
        <Sparkles size={16} className="shrink-0 text-oro" aria-hidden="true" />
        <span>
          {una ? `Tienes «${activas[0].nombre}» apartada` : `Tienes ${activas.length} piezas apartadas`} hasta las{" "}
          {formatearHora(primera)} · <span className="text-oro underline">Escríbenos para no perder{una ? "la" : "las"}</span>
        </span>
      </Link>
    </div>
  );
}
