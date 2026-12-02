"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import type { EstadoFormulario } from "@/app/admin/acciones";
import { claseBoton } from "./ui";

/** Botón «Eliminar» que pide confirmar en un segundo toque (sin ventanas emergentes del navegador). */
export function BotonEliminar({
  que,
  eliminar,
  alTerminar,
}: {
  /** Lo que se va a eliminar, para el botón de confirmación: «Sí, eliminar …». */
  que: string;
  eliminar: () => Promise<EstadoFormulario>;
  alTerminar: (r: EstadoFormulario) => void;
}) {
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, iniciar] = useTransition();

  if (!confirmar) {
    return (
      <button type="button" onClick={() => setConfirmar(true)} className={claseBoton("peligro")}>
        <Trash2 size={16} /> Eliminar
      </button>
    );
  }
  return (
    <>
      <button
        type="button"
        disabled={ocupado}
        onClick={() => iniciar(async () => alTerminar(await eliminar()))}
        className={claseBoton("peligro")}
      >
        Sí, eliminar {que}
      </button>
      <button type="button" onClick={() => setConfirmar(false)} className={claseBoton("secundario")}>
        Cancelar
      </button>
    </>
  );
}
