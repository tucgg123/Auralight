"use client";

/**
 * Preferencias de privacidad del visitante.
 *
 * El sitio público no usa cookies: ni de publicidad, ni de analítica, ni de rastreo. Lo único que
 * guarda en el navegador es el carrito y la lista de deseos (localStorage), para que no se pierdan
 * al recargar o volver otro día. Eso es «funcional» y se puede desactivar: entonces las listas viven
 * solo mientras la pestaña esté abierta. La preferencia misma se guarda (es necesaria para no
 * volver a preguntar en cada página), igual que la reserva en curso («auralight:llave» y
 * «auralight:apartadas», ver mis-reservas.ts), que evita que el cliente se quede por fuera de su propia reserva.
 *
 * El panel de administración sí usa cookies de sesión (httpOnly), pero solo para quien inicia sesión.
 */
import { useSyncExternalStore } from "react";

export const CLAVE_PRIVACIDAD = "auralight:privacidad";
/** Si cambia lo que se guarda en el navegador, sube la versión para volver a preguntar. */
const VERSION = 1;
/** Claves funcionales: se borran si la persona desactiva el almacenamiento. */
export const CLAVES_FUNCIONALES = ["auralight:carrito", "auralight:deseos"];

export interface PreferenciaPrivacidad {
  version: number;
  /** true: recordar carrito y lista de deseos en este navegador. */
  funcionales: boolean;
  fecha: string;
}

type Estado = PreferenciaPrivacidad | null;

const oyentes = new Set<() => void>();
let crudoCache: string | null | undefined;
let cache: Estado = null;
/** Si el navegador no deja guardar nada (navegación privada estricta), se recuerda en memoria. */
let enMemoria: Estado = null;
let panelAbierto = false;

function leer(): Estado {
  let crudo: string | null;
  try {
    crudo = window.localStorage.getItem(CLAVE_PRIVACIDAD);
  } catch {
    return enMemoria;
  }
  if (crudo === crudoCache) return cache;
  crudoCache = crudo;
  try {
    const v = crudo ? (JSON.parse(crudo) as PreferenciaPrivacidad) : null;
    cache = v && v.version === VERSION && typeof v.funcionales === "boolean" ? v : null;
  } catch {
    cache = null;
  }
  return cache ?? enMemoria;
}

function avisar() {
  oyentes.forEach((o) => o());
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  const alCambiar = (e: StorageEvent) => {
    if (e.key === CLAVE_PRIVACIDAD || e.key === null) oyente();
  };
  window.addEventListener("storage", alCambiar);
  return () => {
    oyentes.delete(oyente);
    window.removeEventListener("storage", alCambiar);
  };
}

/** Oyentes internos (por ejemplo, el carrito) que deben reaccionar cuando cambia la preferencia. */
const alCambiarPreferencia = new Set<(funcionales: boolean) => void>();
export function escucharPreferencia(fn: (funcionales: boolean) => void) {
  alCambiarPreferencia.add(fn);
  return () => alCambiarPreferencia.delete(fn);
}

/**
 * ¿Se puede recordar el carrito y la lista de deseos en este navegador?
 * Mientras la persona no decida, sí (el aviso le dice que puede desactivarlo).
 */
export function recordarPermitido() {
  if (typeof window === "undefined") return false;
  return leer()?.funcionales ?? true;
}

export function guardarPreferencia(funcionales: boolean) {
  const valor: PreferenciaPrivacidad = { version: VERSION, funcionales, fecha: new Date().toISOString() };
  enMemoria = valor;
  try {
    window.localStorage.setItem(CLAVE_PRIVACIDAD, JSON.stringify(valor));
    if (!funcionales) CLAVES_FUNCIONALES.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Sin almacenamiento: la preferencia vale mientras la pestaña esté abierta.
  }
  panelAbierto = false;
  alCambiarPreferencia.forEach((fn) => fn(funcionales));
  avisar();
}

/** Vuelve a mostrar el aviso con las opciones (enlace «Preferencias de privacidad» del pie). */
export function abrirPreferencias() {
  panelAbierto = true;
  avisar();
}

export function cerrarPreferencias() {
  panelAbierto = false;
  avisar();
}

/** `listo` es false en el servidor y en el primer render, para no mostrar el aviso antes de tiempo. */
export function usePrivacidad() {
  const preferencia = useSyncExternalStore(suscribir, leer, () => null);
  const abierto = useSyncExternalStore(
    suscribir,
    () => panelAbierto,
    () => false,
  );
  const listo = useSyncExternalStore(
    suscribir,
    () => true,
    () => false,
  );
  return { preferencia, abierto, listo };
}
