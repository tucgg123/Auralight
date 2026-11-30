"use client";

import { useEffect, useState, type ReactNode } from "react";
import { sincronizarReservas, useMisReservas } from "@/lib/mis-reservas";
import { BotonReservar, type PiezaReserva } from "./BotonReservar";

/**
 * Lo que se ve en la pieza para apartarla. La página llega del servidor (y puede tener hasta un
 * minuto de caché), así que aquí se corrige con lo que sabe este navegador:
 * - si la reserva es tuya, ves «la tienes apartada tú» aunque la página diga «alguien la está apartando»;
 * - si la soltaste, vuelve a aparecer «Lo quiero» sin esperar a que se refresque la página.
 */
export function ZonaReserva({
  api,
  pieza,
  estado,
  enlace,
  enlaceApartada,
  enlaceAvisar,
  extras,
  ocupada,
}: {
  api: string | null;
  pieza: PiezaReserva;
  /** Estado de la pieza según el servidor. */
  estado: "DISPONIBLE" | "RESERVADA";
  enlace: string;
  enlaceApartada: string;
  enlaceAvisar: string;
  /** Carrito y deseos, debajo de «Lo quiero». */
  extras?: ReactNode;
  /** Lo que ve quien no tiene la reserva cuando otra persona la apartó. */
  ocupada: ReactNode;
}) {
  const mias = useMisReservas();
  const mia = mias.find((r) => r.codigo === pieza.codigo);
  const [liberadaAqui, setLiberadaAqui] = useState(false);

  // Si este navegador cree tener la pieza, se confirma con la API (pudo cancelarse desde el panel).
  const tieneCopia = Boolean(mia);
  useEffect(() => {
    if (api && tieneCopia) void sincronizarReservas(api);
  }, [api, tieneCopia]);

  if (estado === "RESERVADA" && !mia && !liberadaAqui) return <>{ocupada}</>;

  return (
    <>
      <BotonReservar
        api={api}
        pieza={pieza}
        mia={mia}
        enlace={enlace}
        enlaceApartada={enlaceApartada}
        enlaceAvisar={enlaceAvisar}
        onLiberada={() => setLiberadaAqui(true)}
      />
      {!mia && extras}
    </>
  );
}
