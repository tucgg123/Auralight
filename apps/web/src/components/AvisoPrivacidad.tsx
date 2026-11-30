"use client";

import Link from "next/link";
import { useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { abrirPreferencias, cerrarPreferencias, guardarPreferencia, usePrivacidad } from "@/lib/privacidad";

/**
 * Aviso de cookies y almacenamiento. Sale la primera vez y cuando la persona abre
 * «Preferencias de privacidad» desde el pie de página.
 */
export function AvisoPrivacidad() {
  const { preferencia, abierto, listo } = usePrivacidad();
  if (!listo || (!abierto && preferencia !== null)) return null;
  return <Panel configurando={abierto} preferencia={preferencia} />;
}

/** Se monta cada vez que se abre, así la casilla arranca con la preferencia guardada. */
function Panel({
  configurando,
  preferencia,
}: {
  configurando: boolean;
  preferencia: ReturnType<typeof usePrivacidad>["preferencia"];
}) {
  const [recordar, setRecordar] = useState(preferencia?.funcionales ?? true);

  return (
    <div
      role="region"
      aria-label="Aviso de privacidad"
      className="fixed inset-x-0 bottom-0 z-50 p-3 sm:p-4"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto max-w-3xl rounded-2xl border border-borde bg-carbon/95 p-4 shadow-2xl shadow-black/60 backdrop-blur sm:p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck size={20} className="mt-0.5 shrink-0 text-oro" aria-hidden="true" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold text-marfil">Tu privacidad</p>
            <p className="mt-1 text-humo">
              No usamos cookies de publicidad ni de rastreo. Solo guardamos en tu navegador tu carrito y tu lista de
              deseos, para que no se pierdan al volver. Puedes desactivarlo cuando quieras.{" "}
              <Link href="/privacidad#cookies" className="text-pavo-claro underline-offset-2 hover:underline">
                Más información
              </Link>
            </p>

            {configurando && (
              <fieldset className="mt-4 space-y-3 rounded-xl border border-borde bg-noche/60 p-3">
                <legend className="sr-only">Qué guardamos en tu navegador</legend>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-marfil">Necesario</p>
                    <p className="text-xs text-humo">Recordar esta elección. Siempre activo.</p>
                  </div>
                  <span className="shrink-0 text-xs text-humo">Siempre</span>
                </div>
                <label className="flex cursor-pointer items-start justify-between gap-3">
                  <span>
                    <span className="block text-marfil">Carrito y lista de deseos</span>
                    <span className="block text-xs text-humo">
                      Si lo desactivas, funcionan mientras tengas la página abierta y se borran al cerrarla.
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={recordar}
                    onChange={(e) => setRecordar(e.target.checked)}
                    className="mt-1 size-5 shrink-0 accent-[var(--color-oro)]"
                  />
                </label>
              </fieldset>
            )}

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {configurando ? (
                <button
                  type="button"
                  onClick={() => guardarPreferencia(recordar)}
                  className="rounded-full bg-gradient-to-b from-oro-claro to-oro px-5 py-2.5 text-sm font-semibold text-noche hover:brightness-110"
                >
                  Guardar preferencias
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => guardarPreferencia(true)}
                    className="rounded-full bg-gradient-to-b from-oro-claro to-oro px-5 py-2.5 text-sm font-semibold text-noche hover:brightness-110"
                  >
                    Aceptar
                  </button>
                  <button
                    type="button"
                    onClick={() => guardarPreferencia(false)}
                    className="rounded-full border border-borde px-5 py-2.5 text-sm text-marfil hover:border-oro"
                  >
                    Solo lo necesario
                  </button>
                </>
              )}
            </div>
          </div>
          {configurando && preferencia !== null && (
            <button
              type="button"
              onClick={cerrarPreferencias}
              aria-label="Cerrar sin cambiar"
              className="-m-1 shrink-0 rounded-full p-1 text-humo hover:text-marfil"
            >
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Botón para volver a abrir el aviso (pie de página y política de privacidad). */
export function BotonPreferenciasPrivacidad({
  className = "text-left text-marfil/80 hover:text-oro",
  children = "Preferencias de privacidad",
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <button type="button" onClick={abrirPreferencias} className={className}>
      {children}
    </button>
  );
}
