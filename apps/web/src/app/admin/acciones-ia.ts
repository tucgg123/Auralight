"use server";

import { unstable_rethrow } from "next/navigation";
import { apiAdmin, ErrorApi } from "@/lib/admin/api";
import type { Publico } from "@/lib/tipos";

export interface SugerenciaIa {
  nombre: string;
  categoria: string | null;
  material: string;
  publico: Publico;
  descripcion: string;
}

/** Pide a la API (y ella a Gemini) una sugerencia para la foto ya subida. */
export async function sugerirConIa(publicId: string): Promise<SugerenciaIa | { error: string }> {
  try {
    return await apiAdmin<SugerenciaIa>("/admin/ia/sugerencia", { method: "POST", body: JSON.stringify({ publicId }) });
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ErrorApi && e.status === 429) return { error: "Muchas sugerencias seguidas. Espera un minuto." };
    return { error: e instanceof ErrorApi ? e.message : "No se pudo pedir la sugerencia." };
  }
}

/** ¿Está configurada la IA en la API? Si no, el formulario no muestra el botón. */
export async function iaActiva(): Promise<boolean> {
  try {
    return (await apiAdmin<{ activa: boolean }>("/admin/ia/estado")).activa;
  } catch (e) {
    unstable_rethrow(e);
    return false;
  }
}
