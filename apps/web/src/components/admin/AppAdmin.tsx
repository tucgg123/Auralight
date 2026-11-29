"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

/** Evento que Chrome/Edge disparan cuando el panel se puede instalar como app. */
interface EventoInstalar extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Registra el service worker del panel (solo cubre /admin, la tienda no se toca).
 * El service worker no guarda datos: solo permite instalar el panel y muestra
 * una pantalla «sin conexión» si se abre sin internet.
 */
export function RegistrarAppAdmin() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/admin-sw.js", { scope: "/admin" }).catch(() => {
      // Si falla, el panel sigue funcionando igual en el navegador.
    });
  }, []);
  return null;
}

/** Botón «Instalar app». Solo aparece cuando el navegador ofrece instalar y aún no está instalada. */
export function BotonInstalarApp() {
  const [evento, setEvento] = useState<EventoInstalar | null>(null);

  useEffect(() => {
    const alOfrecer = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalar);
    };
    const alInstalar = () => setEvento(null);
    window.addEventListener("beforeinstallprompt", alOfrecer);
    window.addEventListener("appinstalled", alInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", alOfrecer);
      window.removeEventListener("appinstalled", alInstalar);
    };
  }, []);

  if (!evento) return null;

  return (
    <button
      type="button"
      onClick={async () => {
        await evento.prompt();
        await evento.userChoice;
        setEvento(null);
      }}
      className="flex items-center gap-1 text-xs text-humo hover:text-oro"
      aria-label="Instalar app"
    >
      <Download size={16} /> <span className="hidden sm:inline">Instalar app</span>
    </button>
  );
}
