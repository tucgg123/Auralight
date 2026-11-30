"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellOff, BellRing, Send, Share, X } from "lucide-react";
import {
  activarAvisos,
  desactivarAvisos,
  probarAvisos,
  quitarDispositivo,
  type EstadoFormulario,
} from "@/app/admin/acciones";
import type { EstadoAvisos } from "@/lib/admin/api";
import { Aviso, claseBoton } from "./ui";

/**
 * Qué puede hacer este navegador con los avisos:
 * - "cargando": todavía no se sabe (primer render).
 * - "iphone-sin-instalar": iPhone/iPad en Safari. Apple solo deja recibir avisos si el panel
 *   está agregado a la pantalla de inicio y se abre desde ese ícono (iOS 16.4 o más nuevo).
 * - "no-soportado": navegador sin avisos (por ejemplo, un iPhone con iOS viejo).
 * - "bloqueado": la persona dijo «No permitir»; solo se cambia desde los ajustes del celular.
 * - "listo": se puede activar o ya está activo.
 */
type Soporte = "cargando" | "iphone-sin-instalar" | "no-soportado" | "bloqueado" | "listo";

function detectarSoporte(): Soporte {
  const esApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const instalada =
    window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  const tienePush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

  if (esApple && !instalada) return "iphone-sin-instalar";
  if (!tienePush) return "no-soportado";
  if (Notification.permission === "denied") return "bloqueado";
  return "listo";
}

/** La clave pública VAPID viene en base64 «url»; el navegador la pide en bytes. */
function claveEnBytes(base64: string) {
  const relleno = "=".repeat((4 - (base64.length % 4)) % 4);
  const crudo = atob((base64 + relleno).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(crudo, (c) => c.charCodeAt(0));
}

/** Si el servicio de avisos del celular no responde, mejor decirlo que dejar el botón girando. */
function conLimite<T>(promesa: Promise<T>, ms = 20_000) {
  return Promise.race([promesa, new Promise<never>((_, no) => setTimeout(() => no(new Error("tiempo")), ms))]);
}

async function registroPanel() {
  // El service worker del panel ya lo registra RegistrarAppAdmin; aquí solo se espera a que esté listo.
  return (await navigator.serviceWorker.getRegistration("/admin")) ?? navigator.serviceWorker.register("/admin-sw.js", { scope: "/admin" });
}

/** Tarjeta de la página de Reservas para activar los avisos de reservas nuevas en este celular. */
export function AvisosCelular({ estado }: { estado: EstadoAvisos | null }) {
  const [soporte, setSoporte] = useState<Soporte>("cargando");
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [resultado, setResultado] = useState<EstadoFormulario>();
  const [ocupado, iniciar] = useTransition();

  useEffect(() => {
    const s = detectarSoporte();
    setSoporte(s);
    if (s !== "listo") return;
    registroPanel()
      .then((r) => r.pushManager.getSubscription())
      .then((sub) => setEndpoint(sub?.endpoint ?? null))
      .catch(() => setEndpoint(null));
  }, []);

  // La API todavía no tiene las claves: no se muestra nada que el administrador no pueda usar.
  if (!estado?.activos || !estado.clavePublica) return null;
  const clavePublica = estado.clavePublica;

  const activar = () =>
    iniciar(async () => {
      setResultado(undefined);
      try {
        const permiso = await Notification.requestPermission();
        if (permiso !== "granted") {
          setSoporte(permiso === "denied" ? "bloqueado" : "listo");
          setResultado({ error: "Para recibir avisos tienes que tocar «Permitir»." });
          return;
        }
        const registro = await registroPanel();
        await navigator.serviceWorker.ready;
        const sub =
          (await registro.pushManager.getSubscription()) ??
          (await conLimite(registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveEnBytes(clavePublica) })));
        const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
        const r = await activarAvisos({ endpoint: json.endpoint, keys: json.keys });
        setResultado(r);
        if (r.ok) setEndpoint(json.endpoint);
      } catch {
        setResultado({ error: "No se pudieron activar los avisos en este dispositivo. Intenta de nuevo." });
      }
    });

  const desactivar = () =>
    iniciar(async () => {
      setResultado(undefined);
      const registro = await registroPanel();
      const sub = await registro.pushManager.getSubscription();
      if (sub) {
        setResultado(await desactivarAvisos(sub.endpoint));
        await sub.unsubscribe().catch(() => undefined);
      }
      setEndpoint(null);
    });

  const activoAqui = endpoint !== null;
  const otros = estado.dispositivos;

  return (
    <section className="rounded-2xl border border-borde bg-carbon/60 p-4" aria-labelledby="titulo-avisos">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-oro" aria-hidden="true">
          {activoAqui ? <BellRing size={20} /> : <Bell size={20} />}
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <h2 id="titulo-avisos" className="text-marfil">
              Avisos en el celular
            </h2>
            <p className="mt-0.5 text-sm text-humo">
              {activoAqui
                ? "Activos en este dispositivo: te llega un aviso apenas alguien aparta una pieza o hace un pedido."
                : "Recibe un aviso en el celular apenas alguien aparte una pieza, aunque tengas el panel cerrado."}
            </p>
          </div>

          {soporte === "iphone-sin-instalar" && (
            <div className="rounded-xl border border-oro/30 bg-oro/5 p-3 text-sm text-marfil/90">
              <p className="font-medium text-marfil">En iPhone, primero agrega el panel a tu pantalla de inicio:</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-humo">
                <li>
                  Abre esta página en <span className="text-marfil">Safari</span> y toca{" "}
                  <Share size={14} className="inline align-[-2px]" aria-label="Compartir" />{" "}
                  <span className="text-marfil">Compartir</span>.
                </li>
                <li>
                  Elige <span className="text-marfil">«Agregar a inicio»</span>.
                </li>
                <li>Abre Auralight desde el ícono nuevo, entra a Reservas y toca «Activar avisos».</li>
              </ol>
              <p className="mt-2 text-xs text-humo">Apple solo permite avisos así, y desde iOS 16.4 en adelante.</p>
            </div>
          )}

          {soporte === "no-soportado" && (
            <p className="text-sm text-humo">
              Este navegador no puede recibir avisos. En Android usa Chrome; en iPhone, actualiza a iOS 16.4 o más nuevo.
            </p>
          )}

          {soporte === "bloqueado" && (
            <p className="text-sm text-humo">
              Los avisos están bloqueados para el panel. Actívalos en los ajustes del celular (Notificaciones → Auralight) y
              vuelve a abrir esta página.
            </p>
          )}

          <Aviso estado={resultado} />

          {soporte === "listo" && (
            <div className="flex flex-wrap gap-2">
              {activoAqui ? (
                <>
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() => iniciar(async () => setResultado(await probarAvisos()))}
                    className={claseBoton("secundario")}
                  >
                    <Send size={16} /> Enviar aviso de prueba
                  </button>
                  <button type="button" disabled={ocupado} onClick={desactivar} className={claseBoton("secundario")}>
                    <BellOff size={16} /> Desactivar aquí
                  </button>
                </>
              ) : (
                <button type="button" disabled={ocupado} onClick={activar} className={claseBoton("principal")}>
                  <Bell size={16} /> {ocupado ? "Activando…" : "Activar avisos en este dispositivo"}
                </button>
              )}
            </div>
          )}

          {otros.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-xs text-humo hover:text-oro">
                {otros.length === 1 ? "1 dispositivo recibe avisos" : `${otros.length} dispositivos reciben avisos`}
              </summary>
              <ul className="mt-2 divide-y divide-borde rounded-xl border border-borde">
                {otros.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="text-marfil/90">{d.dispositivo}</span>
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => iniciar(async () => setResultado(await quitarDispositivo(d.id)))}
                      className="flex items-center gap-1 text-xs text-humo hover:text-red-300"
                      aria-label={`Quitar ${d.dispositivo}`}
                    >
                      <X size={14} /> Quitar
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
    </section>
  );
}
