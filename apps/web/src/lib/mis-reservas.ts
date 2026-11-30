"use client";

/**
 * Las piezas que este navegador tiene apartadas, para que el cliente que aparta y se va
 * (sin enviar el WhatsApp) las encuentre al volver: como suyas, no como «alguien la está apartando».
 *
 * Se guarda en el navegador (localStorage), sin cuenta ni datos personales:
 * - `auralight:llave`: la llave que entregó la API al apartar. Con ella la API reconoce las reservas
 *   de este navegador (aunque cambie de wifi a datos) y deja cancelarlas. Es funcional: sin ella no
 *   hay forma de mostrarle al cliente su propia reserva.
 * - `auralight:apartadas`: una copia de esas reservas (pieza y hora de vencimiento), para mostrarlas
 *   sin esperar a la API. La verdad siempre la tiene la API: al abrir la pieza o el carrito se consulta.
 *
 * Si el navegador bloquea el almacenamiento (navegación privada), todo funciona igual mientras la
 * pestaña siga abierta; al volver, la pieza se verá apartada y el aviso sugiere escribir por WhatsApp.
 */
import { useSyncExternalStore } from "react";

const CLAVE_LLAVE = "auralight:llave";
const CLAVE_APARTADAS = "auralight:apartadas";
const FORMATO_LLAVE = /^[A-Za-z0-9_-]{43}$/;

export interface MiReserva {
  id: string;
  codigo: string;
  nombre: string;
  precio: number;
  categoria: { singular: string; articulo: string };
  estado: "ACTIVA" | "CONFIRMADA";
  /** null si ya está confirmada: no vence. */
  expiraEn: string | null;
}

const VACIA: MiReserva[] = [];
const oyentes = new Set<() => void>();
let crudoCache: string | null = null;
let cache: MiReserva[] = VACIA;
let llaveEnMemoria: string | null = null;

function leerCrudo(clave: string): string | null {
  try {
    return window.localStorage.getItem(clave);
  } catch {
    return null;
  }
}

function escribirCrudo(clave: string, valor: string | null) {
  try {
    if (valor === null) window.localStorage.removeItem(clave);
    else window.localStorage.setItem(clave, valor);
  } catch {
    // Sin almacenamiento: vive en memoria mientras la pestaña esté abierta.
  }
}

export function vigente(r: Pick<MiReserva, "expiraEn">, ahora = Date.now()) {
  return r.expiraEn === null || new Date(r.expiraEn).getTime() > ahora;
}

function leer(): MiReserva[] {
  const crudo = leerCrudo(CLAVE_APARTADAS);
  if (crudo === null) return cache; // sin almacenamiento: lo que haya en memoria
  if (crudo === crudoCache) return cache;
  crudoCache = crudo;
  try {
    const valor: unknown = JSON.parse(crudo);
    cache = Array.isArray(valor)
      ? (valor as MiReserva[]).filter(
          (r) => r && typeof r.id === "string" && typeof r.codigo === "string" && typeof r.precio === "number" && r.categoria,
        )
      : VACIA;
  } catch {
    cache = VACIA;
  }
  return cache;
}

function escribir(lista: MiReserva[]) {
  cache = lista.length ? lista : VACIA;
  crudoCache = JSON.stringify(cache);
  escribirCrudo(CLAVE_APARTADAS, cache.length ? crudoCache : null);
  oyentes.forEach((o) => o());
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  const alCambiar = (e: StorageEvent) => {
    if (e.key === CLAVE_APARTADAS) oyente();
  };
  window.addEventListener("storage", alCambiar);
  // Cada 15 s se vuelve a mirar, para que una reserva que venció deje de mostrarse sola.
  const reloj = window.setInterval(oyente, 15_000);
  return () => {
    oyentes.delete(oyente);
    window.removeEventListener("storage", alCambiar);
    window.clearInterval(reloj);
  };
}

/** Llave de este navegador, si ya apartó alguna vez. */
export function leerLlave(): string | undefined {
  const llave = leerCrudo(CLAVE_LLAVE) ?? llaveEnMemoria;
  return llave && FORMATO_LLAVE.test(llave) ? llave : undefined;
}

export function guardarLlave(llave: unknown) {
  if (typeof llave !== "string" || !FORMATO_LLAVE.test(llave)) return;
  llaveEnMemoria = llave;
  escribirCrudo(CLAVE_LLAVE, llave);
}

/** Suma (o reemplaza) reservas recién hechas. */
export function recordarReservas(nuevas: MiReserva[]) {
  const codigos = new Set(nuevas.map((r) => r.codigo));
  escribir([...leer().filter((r) => !codigos.has(r.codigo) && vigente(r)), ...nuevas]);
}

export function olvidarReserva(codigo: string) {
  escribir(leer().filter((r) => r.codigo !== codigo));
}

let vigentesCache: { base: MiReserva[]; clave: string; valor: MiReserva[] } | null = null;

/** Las reservas guardadas que no han vencido. Devuelve el mismo arreglo mientras nada cambie. */
function leerVigentes(): MiReserva[] {
  const base = leer();
  const valor = base.filter((r) => vigente(r));
  const clave = valor.map((r) => r.id).join(",");
  if (vigentesCache && vigentesCache.base === base && vigentesCache.clave === clave) return vigentesCache.valor;
  vigentesCache = { base, clave, valor: valor.length === base.length ? base : valor.length ? valor : VACIA };
  return vigentesCache.valor;
}

/**
 * Reservas de este navegador que siguen corriendo. Vacía en el servidor y en el primer render.
 * Una reserva que vence deja de aparecer sola (el reloj de `suscribir` la revisa cada 15 s).
 */
export function useMisReservas() {
  return useSyncExternalStore(suscribir, leerVigentes, () => VACIA);
}

/**
 * Pregunta a la API qué tiene apartado este navegador y actualiza la copia local.
 * Devuelve null si no hay llave o la API no respondió (se conserva la copia local).
 */
export async function sincronizarReservas(api: string): Promise<MiReserva[] | null> {
  const llave = leerLlave();
  if (!llave) {
    if (leer().length) escribir(VACIA);
    return null;
  }
  try {
    const res = await fetch(`${api}/reservas/mias`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ llave }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return null;
    const cuerpo = (await res.json()) as { reservas?: MiReserva[] };
    if (!Array.isArray(cuerpo.reservas)) return null;
    const lista = cuerpo.reservas.map((r) => ({
      ...r,
      expiraEn: r.expiraEn ? new Date(r.expiraEn).toISOString() : null,
    }));
    escribir(lista);
    return lista;
  } catch {
    return null;
  }
}

/** El cliente suelta su reserva. Devuelve un mensaje de error para mostrar, o null si salió bien. */
export async function cancelarReserva(api: string, reserva: Pick<MiReserva, "id" | "codigo">): Promise<string | null> {
  const llave = leerLlave();
  if (!llave) {
    olvidarReserva(reserva.codigo);
    return null;
  }
  try {
    const res = await fetch(`${api}/reservas/cancelar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: reserva.id, llave }),
      signal: AbortSignal.timeout(15_000),
    });
    const cuerpo = (await res.json().catch(() => ({}))) as { mensaje?: string };
    if (res.ok || res.status === 404) {
      olvidarReserva(reserva.codigo);
      return null;
    }
    return cuerpo.mensaje ?? "No pudimos soltarla. Intenta de nuevo o escríbenos por WhatsApp.";
  } catch {
    return "No pudimos conectarnos. Revisa tu conexión e intenta de nuevo.";
  }
}
