"use client";

import { useEffect, useState } from "react";
import type { EstadoPieza } from "./tipos";

export type EstadoEnVivo = EstadoPieza | "NO_EXISTE";

/**
 * Consulta a la API el estado actual de varias piezas guardadas en el navegador
 * (pudieron venderse desde que el cliente las guardó). Sin API (demo), no consulta nada.
 */
export function useEstadosEnVivo(api: string | null, codigos: string[]) {
  const [estados, setEstados] = useState<Record<string, EstadoEnVivo>>({});
  const clave = [...codigos].sort().join(",");

  useEffect(() => {
    if (!api || !clave) return;
    let vigente = true;
    Promise.all(
      clave.split(",").map(async (codigo) => {
        try {
          const res = await fetch(`${api}/productos/${encodeURIComponent(codigo)}`, {
            cache: "no-store",
            signal: AbortSignal.timeout(20_000),
          });
          if (res.status === 404) return [codigo, "NO_EXISTE"] as const;
          if (!res.ok) return null;
          const p = (await res.json()) as { estado: EstadoPieza };
          return [codigo, p.estado] as const;
        } catch {
          return null; // Sin respuesta: no se marca nada, el pedido igual lo verifica.
        }
      }),
    ).then((pares) => {
      if (!vigente) return;
      setEstados((antes) => {
        const nuevo = { ...antes };
        for (const par of pares) if (par) nuevo[par[0]] = par[1];
        return nuevo;
      });
    });
    return () => {
      vigente = false;
    };
  }, [api, clave]);

  return estados;
}
