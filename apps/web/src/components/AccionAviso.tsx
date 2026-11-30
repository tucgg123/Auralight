"use client";

import { useState } from "react";
import Link from "next/link";

type Accion = "confirmar" | "baja";

const textos = {
  confirmar: {
    boton: "Sí, quiero recibir avisos",
    enviando: "Confirmando…",
    listo: (email: string) => `¡Listo! Te escribiremos a ${email} cuando subamos piezas nuevas.`,
  },
  baja: {
    boton: "Dejar de recibir avisos",
    enviando: "Un momento…",
    listo: (email: string) => `Hecho. Ya no enviaremos avisos a ${email}. Puedes volver a suscribirte cuando quieras.`,
  },
};

/**
 * Botón de las páginas a las que llevan los enlaces del correo.
 * Se pide un clic (no se hace solo al abrir la página) porque algunos correos abren los enlaces por su cuenta para revisarlos.
 */
export function AccionAviso({ api, accion, token }: { api: string; accion: Accion; token: string }) {
  const [estado, setEstado] = useState<{ paso: "inicial" | "enviando" } | { paso: "listo" | "error"; mensaje: string }>({
    paso: "inicial",
  });
  const t = textos[accion];

  async function ejecutar() {
    setEstado({ paso: "enviando" });
    try {
      const res = await fetch(`${api}/novedades/${accion}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        signal: AbortSignal.timeout(30_000),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as { email?: string; mensaje?: string | string[] };
      if (res.ok) return setEstado({ paso: "listo", mensaje: t.listo(cuerpo.email ?? "tu correo") });
      const mensaje = Array.isArray(cuerpo.mensaje) ? cuerpo.mensaje[0] : cuerpo.mensaje;
      setEstado({ paso: "error", mensaje: mensaje ?? "Algo salió mal. Intenta otra vez." });
    } catch {
      setEstado({ paso: "error", mensaje: "No pudimos conectarnos. Intenta otra vez en un momento." });
    }
  }

  if (estado.paso === "listo") {
    return (
      <div role="status">
        <p className="text-marfil">{estado.mensaje}</p>
        <Link href="/catalogo" className="mt-6 inline-block text-oro hover:underline">
          Ver el catálogo
        </Link>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={ejecutar}
        disabled={estado.paso === "enviando"}
        className="inline-flex items-center justify-center rounded-full bg-gradient-to-b from-oro-claro to-oro px-8 py-3 text-sm font-semibold text-noche transition hover:brightness-110 disabled:opacity-80"
      >
        {estado.paso === "enviando" ? t.enviando : t.boton}
      </button>
      {estado.paso === "error" && (
        <p role="alert" className="mt-3 text-sm text-oro-claro">
          {estado.mensaje}
        </p>
      )}
    </div>
  );
}
