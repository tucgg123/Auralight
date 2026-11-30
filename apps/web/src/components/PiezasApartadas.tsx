"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { enlaceWhatsApp, formatearHora, formatearPrecio, mensajePedido } from "@/lib/formato";
import { cancelarReserva, sincronizarReservas, useMisReservas, type MiReserva } from "@/lib/mis-reservas";
import { IconoWhatsApp } from "./BotonWhatsApp";

const claseBoton =
  "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition bg-gradient-to-b from-oro-claro to-oro text-noche shadow-[0_8px_30px_-10px_rgba(212,175,106,0.7)] hover:brightness-110";

/**
 * «Tus piezas apartadas», en el carrito. Es para quien hizo el pedido (o «Lo quiero») y se fue
 * sin mandar el WhatsApp: al volver encuentra sus piezas, puede escribir con todas ya listadas
 * o soltar las que ya no quiera.
 */
export function PiezasApartadas({ api }: { api: string | null }) {
  const mias = useMisReservas();
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [soltando, setSoltando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Lo guardado en el navegador se confirma con la API (el panel pudo liberarlas o venderlas).
  const hay = mias.length > 0;
  useEffect(() => {
    if (api && hay) void sincronizarReservas(api);
  }, [api, hay]);

  if (!hay) return null;

  async function soltar(r: MiReserva) {
    if (!api) return;
    setSoltando(r.id);
    setError(null);
    const e = await cancelarReserva(api, r);
    setSoltando(null);
    if (e) setError(e);
    else setConfirmando(null);
  }

  const activas = mias.filter((r) => r.expiraEn);
  const primera = activas.map((r) => r.expiraEn!).sort()[0];
  const una = mias.length === 1;

  return (
    <section
      id="apartadas"
      aria-labelledby="titulo-apartadas"
      className="mt-8 max-w-2xl scroll-mt-24 rounded-2xl border border-oro/50 bg-oro/10 p-5"
    >
      <h2 id="titulo-apartadas" className="flex items-center gap-2 font-medium text-marfil">
        <Sparkles size={18} className="text-oro" aria-hidden="true" />
        {una ? "Tienes una pieza apartada" : `Tienes ${mias.length} piezas apartadas`}
      </h2>
      <p className="mt-1 text-sm text-marfil/85">
        {primera ? (
          <>
            {una ? "Es tuya hasta las" : "La primera vence a las"} <strong>{formatearHora(primera)}</strong>: si todavía
            no nos escribiste, mándanos el mensaje antes de esa hora para no {una ? "perderla" : "perderlas"}.
          </>
        ) : (
          "Ya las confirmamos contigo. Si necesitas algo, escríbenos por WhatsApp."
        )}
      </p>

      <ul className="mt-3 divide-y divide-oro/20 text-sm">
        {mias.map((r) => (
          <li key={r.id} className="py-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Link href={`/pieza/${r.codigo}`} className="text-marfil hover:text-oro">
                {r.nombre} <span className="font-mono text-humo">#{r.codigo}</span>
              </Link>
              <span className="text-humo">
                {formatearPrecio(r.precio)} ·{" "}
                {r.expiraEn ? `hasta las ${formatearHora(r.expiraEn)}` : "confirmada"}
              </span>
            </div>
            {r.estado === "ACTIVA" && api && (
              <div className="mt-1">
                {confirmando === r.id ? (
                  <span className="flex flex-wrap items-center gap-3">
                    <span className="text-marfil">¿Soltarla? Otra persona podrá apartarla.</span>
                    <button
                      type="button"
                      onClick={() => soltar(r)}
                      disabled={soltando === r.id}
                      aria-busy={soltando === r.id}
                      className="text-marfil underline disabled:opacity-60"
                    >
                      {soltando === r.id ? "Soltándola…" : "Sí, soltarla"}
                    </button>
                    <button type="button" onClick={() => setConfirmando(null)} className="text-oro hover:underline">
                      No
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmando(r.id);
                      setError(null);
                    }}
                    className="text-xs text-humo underline hover:text-marfil"
                  >
                    Ya no la quiero
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm text-marfil">
          {error}
        </p>
      )}

      <a
        href={enlaceWhatsApp(mensajePedido(mias, { apartadas: true }))}
        target="_blank"
        rel="noopener noreferrer"
        className={`${claseBoton} mt-4`}
      >
        <IconoWhatsApp className="h-5 w-5" /> Escribir por WhatsApp
      </a>
    </section>
  );
}
