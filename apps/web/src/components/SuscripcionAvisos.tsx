"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Bell, Check } from "lucide-react";

/** Si la API (plan gratuito de Render) está dormida, puede tardar en despertar. */
const ESPERA_MAXIMA_MS = 30_000;

type Estado = { paso: "inicial" | "enviando" } | { paso: "listo" | "error"; mensaje: string };

/** «Avísame de piezas nuevas»: deja el correo y llega un correo para confirmar. Sin cuenta. */
export function SuscripcionAvisos({ api }: { api: string }) {
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<Estado>({ paso: "inicial" });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEstado({ paso: "enviando" });
    try {
      const res = await fetch(`${api}/novedades/suscribir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
        signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as { mensaje?: string | string[] };
      const mensaje = Array.isArray(cuerpo.mensaje) ? cuerpo.mensaje[0] : cuerpo.mensaje;
      if (res.ok) {
        setEstado({ paso: "listo", mensaje: mensaje ?? "¡Listo! Revisa tu correo para confirmar." });
        return;
      }
      if (res.status === 429) throw new Error("Hiciste varios intentos seguidos. Espera unos minutos y vuelve a intentar.");
      throw new Error(mensaje ?? "No pudimos guardar tu correo. Intenta otra vez.");
    } catch (err) {
      const mensaje =
        err instanceof Error && err.name !== "TimeoutError" && err.name !== "TypeError"
          ? err.message
          : "No pudimos conectarnos. Intenta otra vez en un momento.";
      setEstado({ paso: "error", mensaje });
    }
  }

  if (estado.paso === "listo") {
    return (
      <p role="status" className="flex items-start gap-2 text-sm text-marfil">
        <Check size={18} className="mt-0.5 shrink-0 text-oro" aria-hidden="true" /> {estado.mensaje}
      </p>
    );
  }

  return (
    <form onSubmit={enviar} className="w-full">
      <label htmlFor="correo-avisos" className="sr-only">
        Tu correo
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="correo-avisos"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="tu@correo.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-w-0 flex-1 rounded-full border border-borde bg-carbon px-5 py-3 text-sm text-marfil placeholder:text-humo/70 focus:border-oro focus:outline-none"
        />
        <button
          type="submit"
          disabled={estado.paso === "enviando"}
          aria-busy={estado.paso === "enviando"}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-b from-oro-claro to-oro px-6 py-3 text-sm font-semibold text-noche transition hover:brightness-110 disabled:opacity-80"
        >
          <Bell size={16} aria-hidden="true" />
          {estado.paso === "enviando" ? "Guardando…" : "Avísame"}
        </button>
      </div>
      {estado.paso === "error" && (
        <p role="alert" className="mt-2 text-xs text-oro-claro">
          {estado.mensaje}
        </p>
      )}
      <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs text-humo">
        <input type="checkbox" name="autorizacion" required className="mt-0.5 size-4 shrink-0 accent-[var(--color-oro)]" />
        <span>
          Autorizo a Auralight a usar mi correo solo para avisarme de piezas nuevas, según la{" "}
          <Link href="/privacidad" className="text-pavo-claro underline-offset-2 hover:underline">
            política de tratamiento de datos
          </Link>
          . Me puedo dar de baja con un clic.
        </span>
      </label>
    </form>
  );
}
