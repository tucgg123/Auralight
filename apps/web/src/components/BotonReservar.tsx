"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Sparkles } from "lucide-react";
import { formatearHora } from "@/lib/formato";
import { cancelarReserva, guardarLlave, leerLlave, recordarReservas, type MiReserva } from "@/lib/mis-reservas";
import { BotonWhatsApp, IconoWhatsApp } from "./BotonWhatsApp";

/** Si la API (plan gratuito de Render) está dormida, no hacemos esperar más que esto. */
const ESPERA_MAXIMA_MS = 12_000;

type Estado =
  | { paso: "inicial" }
  | { paso: "apartando" }
  | { paso: "ocupada"; mensaje: string }
  | { paso: "sin-reserva" }
  | { paso: "liberada" };

export type PiezaReserva = Pick<MiReserva, "codigo" | "nombre" | "precio" | "categoria">;

const claseEnlace =
  "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition bg-gradient-to-b from-oro-claro to-oro text-noche shadow-[0_8px_30px_-10px_rgba(212,175,106,0.7)] hover:brightness-110";

/** Minutos que le quedan a la reserva, redondeados hacia arriba (nunca «quedan 0 minutos»). */
function minutosRestantes(expiraEn: string) {
  return Math.max(1, Math.ceil((new Date(expiraEn).getTime() - Date.now()) / 60_000));
}

/**
 * «Lo quiero»: aparta la pieza unos minutos y abre WhatsApp.
 *
 * - Si otra persona la apartó primero, la API responde 409 y se avisa sin abrir WhatsApp.
 * - Si la API no responde a tiempo o falla, igual se abre WhatsApp: la venta no se pierde por eso.
 * - Si la reserva es de este navegador (`mia`), muestra «la tienes apartada tú» con WhatsApp a mano
 *   y la opción de soltarla. Así, quien aparta y se va sin escribir no se encuentra bloqueado al volver.
 */
export function BotonReservar({
  api,
  pieza,
  mia,
  enlace,
  enlaceApartada,
  enlaceAvisar,
  onLiberada,
}: {
  /** URL pública de la API. Sin ella (demo), el botón solo abre WhatsApp. */
  api: string | null;
  pieza: PiezaReserva;
  /** La reserva de este navegador para esta pieza, si la tiene. */
  mia?: MiReserva;
  /** WhatsApp con el mensaje normal. */
  enlace: string;
  /** WhatsApp diciendo que ya la apartó en la web. */
  enlaceApartada: string;
  /** WhatsApp pidiendo aviso si se libera. */
  enlaceAvisar: string;
  /** El cliente soltó su reserva: la pieza vuelve a estar disponible. */
  onLiberada?: () => void;
}) {
  const [estado, setEstado] = useState<Estado>({ paso: "inicial" });
  /** true si la apartó en esta visita (se acaba de abrir WhatsApp); false si volvió a una reserva suya. */
  const [recien, setRecien] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [soltando, setSoltando] = useState(false);
  const [errorSoltar, setErrorSoltar] = useState<string | null>(null);
  const [, setReloj] = useState(0);
  const router = useRouter();
  const codigo = pieza.codigo;

  // Despierta la API apenas se abre la pieza, para que el clic en «Lo quiero» sea rápido.
  useEffect(() => {
    if (api) fetch(`${api}/salud`, { cache: "no-store" }).catch(() => {});
  }, [api]);

  // Mientras la reserva corre, el «quedan N minutos» se actualiza solo.
  useEffect(() => {
    if (!mia?.expiraEn) return;
    const t = window.setInterval(() => setReloj((n) => n + 1), 30_000);
    return () => window.clearInterval(t);
  }, [mia?.expiraEn]);

  async function reservar() {
    if (!api) {
      window.open(enlace, "_blank", "noopener");
      return;
    }
    setEstado({ paso: "apartando" });
    try {
      const res = await fetch(`${api}/reservas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo, llave: leerLlave() }),
        signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as {
        id?: string;
        expiraEn?: string;
        llave?: string;
        mensaje?: string;
      };
      if (res.ok && cuerpo.expiraEn && cuerpo.id) {
        guardarLlave(cuerpo.llave);
        recordarReservas([{ ...pieza, id: cuerpo.id, estado: "ACTIVA", expiraEn: new Date(cuerpo.expiraEn).toISOString() }]);
        setRecien(true);
        setEstado({ paso: "inicial" });
        window.open(enlaceApartada, "_blank", "noopener");
        return;
      }
      if (res.status === 409 || res.status === 404) {
        setEstado({ paso: "ocupada", mensaje: cuerpo.mensaje ?? "Esta pieza acaba de ser reservada." });
        router.refresh();
        return;
      }
      if (res.status === 429 && cuerpo.mensaje) {
        // Demasiadas piezas apartadas o demasiados intentos: se dice por qué y WhatsApp queda a mano.
        setEstado({ paso: "ocupada", mensaje: cuerpo.mensaje });
        return;
      }
      throw new Error(`La API respondió ${res.status}`);
    } catch {
      setEstado({ paso: "sin-reserva" });
      window.open(enlace, "_blank", "noopener");
    }
  }

  async function soltar() {
    if (!api || !mia) return;
    setSoltando(true);
    setErrorSoltar(null);
    const error = await cancelarReserva(api, mia);
    setSoltando(false);
    if (error) {
      setErrorSoltar(error);
      return;
    }
    setConfirmando(false);
    setRecien(false);
    setEstado({ paso: "liberada" });
    onLiberada?.();
  }

  if (mia) {
    const confirmada = mia.estado === "CONFIRMADA";
    return (
      <div role="status" className="rounded-2xl border border-oro/50 bg-oro/10 p-4">
        <p className="flex items-center gap-2 font-medium text-marfil">
          <Sparkles size={18} className="text-oro" aria-hidden="true" />
          {recien ? "¡Te la apartamos!" : "Esta pieza la tienes apartada tú"}
        </p>
        {confirmada ? (
          <p className="mt-1 text-sm text-marfil/85">
            Ya la confirmamos contigo y no vence. Si necesitas algo, escríbenos por WhatsApp.
          </p>
        ) : (
          <p className="mt-1 text-sm text-marfil/85">
            Es tuya hasta las <strong>{formatearHora(mia.expiraEn!)}</strong> (quedan {minutosRestantes(mia.expiraEn!)} min).{" "}
            {recien
              ? "Escríbenos por WhatsApp para acordar el pago y la entrega."
              : "Si todavía no nos escribiste, mándanos el mensaje antes de esa hora para no perderla."}
          </p>
        )}
        <a href={enlaceApartada} target="_blank" rel="noopener noreferrer" className={`${claseEnlace} mt-4`}>
          <IconoWhatsApp className="h-5 w-5" /> {recien ? "Abrir WhatsApp" : "Escribir por WhatsApp"}
        </a>
        {recien && <p className="mt-2 text-xs text-humo">Si WhatsApp no se abrió solo, toca el botón.</p>}

        {!confirmada && api && (
          <div className="mt-4 border-t border-oro/20 pt-3 text-sm">
            {confirmando ? (
              <div>
                <p className="text-marfil">¿Seguro? Si la sueltas, otra persona podrá apartarla.</p>
                <div className="mt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={soltar}
                    disabled={soltando}
                    aria-busy={soltando}
                    className="rounded-full border border-borde px-4 py-2 text-marfil transition hover:border-marfil disabled:opacity-60"
                  >
                    {soltando ? "Soltándola…" : "Sí, soltarla"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmando(false);
                      setErrorSoltar(null);
                    }}
                    className="rounded-full px-4 py-2 text-oro hover:underline"
                  >
                    No, la quiero
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmando(true)} className="text-humo underline hover:text-marfil">
                Ya no la quiero, soltarla
              </button>
            )}
            {errorSoltar && (
              <p role="alert" className="mt-2 text-marfil">
                {errorSoltar}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  if (estado.paso === "ocupada") {
    return (
      <div role="alert" className="rounded-2xl border border-zafiro/50 bg-zafiro/10 p-4">
        <p className="flex items-center gap-2 font-medium text-marfil">
          <Clock size={18} aria-hidden="true" /> {estado.mensaje}
        </p>
        <p className="mt-1 text-sm text-humo">Si la reserva vence, vuelve a estar disponible. Podemos avisarte.</p>
        <BotonWhatsApp variante="secundario" className="mt-4" mensaje="" href={enlaceAvisar}>
          Avísame si se libera
        </BotonWhatsApp>
      </div>
    );
  }

  return (
    <>
      {estado.paso === "liberada" && (
        <p role="status" className="mb-4 text-sm text-marfil">
          Listo, la soltamos. Si cambias de opinión, puedes volver a apartarla mientras nadie más lo haga.
        </p>
      )}
      <button
        type="button"
        onClick={reservar}
        disabled={estado.paso === "apartando"}
        aria-busy={estado.paso === "apartando"}
        className={`${claseEnlace} w-full py-4 text-base disabled:opacity-80 sm:w-auto sm:px-10`}
      >
        <IconoWhatsApp className="h-5 w-5" />
        {estado.paso === "apartando" ? "Apartándola para ti…" : "Lo quiero"}
      </button>
      {estado.paso === "sin-reserva" ? (
        <p className="mt-3 text-xs text-humo">
          No pudimos apartarla automáticamente, pero tu mensaje llega igual.{" "}
          <a href={enlace} target="_blank" rel="noopener noreferrer" className="text-oro underline">
            Abrir WhatsApp
          </a>
        </p>
      ) : (
        <p className="mt-3 text-xs text-humo">
          {api ? "Te la apartamos unos minutos y se abre" : "Se abre"} WhatsApp con el código{" "}
          <span className="font-mono">#{codigo}</span> ya escrito.
        </p>
      )}
    </>
  );
}
