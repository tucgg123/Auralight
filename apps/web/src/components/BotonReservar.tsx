"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Sparkles } from "lucide-react";
import { BotonWhatsApp, IconoWhatsApp } from "./BotonWhatsApp";

const hora = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });

/** Si la API (plan gratuito de Render) está dormida, no hacemos esperar más que esto. */
const ESPERA_MAXIMA_MS = 12_000;

type Estado =
  | { paso: "inicial" }
  | { paso: "apartando" }
  | { paso: "apartada"; expiraEn: string; minutos: number }
  | { paso: "ocupada"; mensaje: string }
  | { paso: "sin-reserva" };

const claseEnlace =
  "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition bg-gradient-to-b from-oro-claro to-oro text-noche shadow-[0_8px_30px_-10px_rgba(212,175,106,0.7)] hover:brightness-110";

/**
 * «Lo quiero»: aparta la pieza unos minutos y abre WhatsApp.
 *
 * - Si otra persona la apartó primero, la API responde 409 y se avisa sin abrir WhatsApp.
 * - Si la API no responde a tiempo o falla, igual se abre WhatsApp: la venta no se pierde por eso.
 */
export function BotonReservar({
  api,
  codigo,
  enlace,
  enlaceApartada,
  enlaceAvisar,
}: {
  /** URL pública de la API. Sin ella (demo), el botón solo abre WhatsApp. */
  api: string | null;
  codigo: string;
  /** WhatsApp con el mensaje normal. */
  enlace: string;
  /** WhatsApp diciendo que ya la apartó en la web. */
  enlaceApartada: string;
  /** WhatsApp pidiendo aviso si se libera. */
  enlaceAvisar: string;
}) {
  const [estado, setEstado] = useState<Estado>({ paso: "inicial" });
  const router = useRouter();

  // Despierta la API apenas se abre la pieza, para que el clic en «Lo quiero» sea rápido.
  useEffect(() => {
    if (api) fetch(`${api}/salud`, { cache: "no-store" }).catch(() => {});
  }, [api]);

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
        body: JSON.stringify({ codigo }),
        signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as { expiraEn?: string; minutos?: number; mensaje?: string };
      if (res.ok && cuerpo.expiraEn) {
        setEstado({ paso: "apartada", expiraEn: cuerpo.expiraEn, minutos: cuerpo.minutos ?? 30 });
        window.open(enlaceApartada, "_blank", "noopener");
        return;
      }
      if (res.status === 409 || res.status === 404) {
        setEstado({ paso: "ocupada", mensaje: cuerpo.mensaje ?? "Esta pieza acaba de ser reservada." });
        router.refresh();
        return;
      }
      throw new Error(`La API respondió ${res.status}`);
    } catch {
      setEstado({ paso: "sin-reserva" });
      window.open(enlace, "_blank", "noopener");
    }
  }

  if (estado.paso === "apartada") {
    return (
      <div role="status" className="rounded-2xl border border-oro/50 bg-oro/10 p-4">
        <p className="flex items-center gap-2 font-medium text-marfil">
          <Sparkles size={18} className="text-oro" aria-hidden="true" /> ¡Te la apartamos!
        </p>
        <p className="mt-1 text-sm text-marfil/85">
          Es tuya hasta las <strong>{hora.format(new Date(estado.expiraEn))}</strong> ({estado.minutos} minutos). Escríbenos por
          WhatsApp para acordar el pago y la entrega.
        </p>
        <a href={enlaceApartada} target="_blank" rel="noopener noreferrer" className={`${claseEnlace} mt-4`}>
          <IconoWhatsApp className="h-5 w-5" /> Abrir WhatsApp
        </a>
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
