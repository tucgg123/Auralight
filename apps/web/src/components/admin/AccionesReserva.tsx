"use client";

import { useState, useTransition } from "react";
import { Check, Clock, Unlock } from "lucide-react";
import { gestionarReserva, type EstadoFormulario } from "@/app/admin/acciones";
import { Aviso, claseBoton } from "./ui";

/** Confirmar, sumar tiempo o liberar una reserva. */
export function AccionesReserva({
  reserva,
}: {
  reserva: { id: string; estado: "ACTIVA" | "CONFIRMADA" | "VENCIDA" | "CANCELADA" | "CONVERTIDA" };
}) {
  const [resultado, setResultado] = useState<EstadoFormulario>();
  const [ocupado, iniciar] = useTransition();
  const [confirmarLiberar, setConfirmarLiberar] = useState(false);
  const hacer = (accion: "confirmar" | "extender" | "liberar", minutos?: number) =>
    iniciar(async () => {
      setResultado(await gestionarReserva(reserva.id, accion, minutos));
      setConfirmarLiberar(false);
    });

  return (
    <div className="space-y-3">
      <Aviso estado={resultado} />
      <div className="flex flex-wrap gap-2">
        {reserva.estado !== "CONFIRMADA" && (
          <button type="button" disabled={ocupado} onClick={() => hacer("confirmar")} className={claseBoton("principal")}>
            <Check size={16} /> Confirmar
          </button>
        )}
        {reserva.estado === "ACTIVA" && (
          <>
            <button type="button" disabled={ocupado} onClick={() => hacer("extender", 60)} className={claseBoton("secundario")}>
              <Clock size={16} /> +1 hora
            </button>
            <button type="button" disabled={ocupado} onClick={() => hacer("extender", 24 * 60)} className={claseBoton("secundario")}>
              +1 día
            </button>
          </>
        )}
        {reserva.estado !== "VENCIDA" &&
          (confirmarLiberar ? (
            <>
              <button type="button" disabled={ocupado} onClick={() => hacer("liberar")} className={claseBoton("peligro")}>
                Sí, liberar
              </button>
              <button type="button" onClick={() => setConfirmarLiberar(false)} className={claseBoton("secundario")}>
                Cancelar
              </button>
            </>
          ) : (
            <button type="button" disabled={ocupado} onClick={() => setConfirmarLiberar(true)} className={claseBoton("secundario")}>
              <Unlock size={16} /> Liberar
            </button>
          ))}
      </div>
    </div>
  );
}
