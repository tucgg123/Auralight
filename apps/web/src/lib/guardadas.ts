"use client";

/**
 * Carrito y lista de deseos del cliente. Se guardan en el navegador (localStorage), sin cuenta,
 * salvo que la persona lo desactive en «Preferencias de privacidad» (ver privacidad.ts):
 * si el cliente cambia de celular o borra los datos del navegador, se pierden, y está bien así.
 *
 * Se guarda una copia mínima de cada pieza (nombre, precio, foto) para mostrar las listas sin
 * esperar a la API; el estado real (vendida, apartada) se consulta aparte al abrir cada página.
 */
import { useCallback, useSyncExternalStore } from "react";
import { MAX_CARRITO, MAX_DESEOS, type PiezaGuardada } from "./pieza-guardada";
import { escucharPreferencia, recordarPermitido } from "./privacidad";

export type { PiezaGuardada };

const VACIA: PiezaGuardada[] = [];

function crearLista(clave: string, maximo: number) {
  const oyentes = new Set<() => void>();
  let crudoCache: string | null = null;
  let cache: PiezaGuardada[] = VACIA;

  // Si la persona desactiva «recordar en este navegador», la lista sigue en memoria mientras la
  // pestaña esté abierta; si lo vuelve a activar, lo que tenga en ese momento se guarda.
  if (typeof window !== "undefined") {
    escucharPreferencia((recordar) => {
      if (!recordar) return;
      crudoCache = JSON.stringify(cache);
      try {
        window.localStorage.setItem(clave, crudoCache);
      } catch {
        // Sin almacenamiento: se sigue en memoria.
      }
    });
  }

  function leer(): PiezaGuardada[] {
    if (!recordarPermitido()) return cache;
    let crudo: string | null = null;
    try {
      crudo = window.localStorage.getItem(clave);
    } catch {
      return cache; // Navegación privada o almacenamiento bloqueado: se trabaja solo en memoria.
    }
    if (crudo === crudoCache) return cache;
    crudoCache = crudo;
    try {
      const valor: unknown = crudo ? JSON.parse(crudo) : [];
      cache = Array.isArray(valor)
        ? (valor as PiezaGuardada[]).filter((p) => p && typeof p.codigo === "string" && typeof p.precio === "number")
        : VACIA;
    } catch {
      cache = VACIA;
    }
    return cache;
  }

  function escribir(lista: PiezaGuardada[]) {
    cache = lista;
    crudoCache = JSON.stringify(lista);
    try {
      if (recordarPermitido()) window.localStorage.setItem(clave, crudoCache);
    } catch {
      // Sin almacenamiento: la lista vive mientras la pestaña esté abierta.
    }
    oyentes.forEach((o) => o());
  }

  function suscribir(oyente: () => void) {
    oyentes.add(oyente);
    // Otra pestaña cambió la lista.
    const alCambiar = (e: StorageEvent) => {
      if (e.key === clave) oyente();
    };
    window.addEventListener("storage", alCambiar);
    return () => {
      oyentes.delete(oyente);
      window.removeEventListener("storage", alCambiar);
    };
  }

  const acciones = {
    /** Devuelve false si la lista ya está llena. */
    agregar(p: PiezaGuardada) {
      const lista = leer();
      if (lista.some((x) => x.codigo === p.codigo)) return true;
      if (lista.length >= maximo) return false;
      escribir([...lista, p]);
      return true;
    },
    quitar(codigo: string) {
      escribir(leer().filter((x) => x.codigo !== codigo));
    },
    quitarVarias(codigos: string[]) {
      const fuera = new Set(codigos);
      escribir(leer().filter((x) => !fuera.has(x.codigo)));
    },
  };

  /** `listo` es false durante el primer render (en el servidor no hay localStorage). */
  function useLista() {
    const piezas = useSyncExternalStore(suscribir, leer, () => VACIA);
    const listo = useSyncExternalStore(
      suscribir,
      () => true,
      () => false,
    );
    const tiene = useCallback((codigo: string) => piezas.some((p) => p.codigo === codigo), [piezas]);
    return { piezas, listo, tiene, lleno: piezas.length >= maximo, maximo, ...acciones };
  }

  return useLista;
}

export const useCarrito = crearLista("auralight:carrito", MAX_CARRITO);
export const useDeseos = crearLista("auralight:deseos", MAX_DESEOS);
