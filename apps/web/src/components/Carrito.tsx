"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Clock, ShoppingBag, Sparkles, Trash2 } from "lucide-react";
import { useEstadosEnVivo, type EstadoEnVivo } from "@/lib/estado-en-vivo";
import { enlaceWhatsApp, formatearHora, formatearPrecio, mensajePedido } from "@/lib/formato";
import { useCarrito, useDeseos, type PiezaGuardada } from "@/lib/guardadas";
import { guardarLlave, leerLlave, recordarReservas, useMisReservas } from "@/lib/mis-reservas";
import { FotoPieza } from "./FotoPieza";
import { IconoWhatsApp } from "./BotonWhatsApp";
import { PiezasApartadas } from "./PiezasApartadas";

/** Si la API (plan gratuito de Render) está dormida, no hacemos esperar más que esto. */
const ESPERA_MAXIMA_MS = 15_000;

type NoDisponible = { codigo: string; motivo: "no-existe" | "vendida" | "reservada" };

type Estado =
  | { paso: "inicial" }
  | { paso: "pidiendo" }
  | { paso: "listo"; apartadas: PiezaGuardada[]; perdidas: PiezaGuardada[]; hasta: string | null; minutos: number; enlace: string }
  | { paso: "error"; mensaje: string }
  | { paso: "sin-reserva"; enlace: string };

const textoEstado: Partial<Record<EstadoEnVivo, string>> = {
  VENDIDA: "Ya se vendió",
  NO_EXISTE: "Ya no está en el catálogo",
  OCULTA: "Ya no está en el catálogo",
  RESERVADA: "Alguien la está apartando",
};

const claseBoton =
  "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition bg-gradient-to-b from-oro-claro to-oro text-noche shadow-[0_8px_30px_-10px_rgba(212,175,106,0.7)] hover:brightness-110";

/**
 * Carrito: el cliente junta varias piezas y las pide en un solo WhatsApp.
 * Con API, primero las aparta todas (las que sigan libres) y el mensaje lista solo esas.
 */
export function Carrito({ api }: { api: string | null }) {
  const carrito = useCarrito();
  const deseos = useDeseos();
  const estados = useEstadosEnVivo(
    api,
    carrito.piezas.map((p) => p.codigo),
  );
  const [estado, setEstado] = useState<Estado>({ paso: "inicial" });
  const mias = useMisReservas();

  // Despierta la API al abrir el carrito, para que el pedido sea rápido.
  useEffect(() => {
    if (api) fetch(`${api}/salud`, { cache: "no-store" }).catch(() => {});
  }, [api]);

  const perdida = (c: string) => estados[c] === "VENDIDA" || estados[c] === "NO_EXISTE" || estados[c] === "OCULTA";
  const pedibles = carrito.piezas.filter((p) => !perdida(p.codigo));
  const total = pedibles.reduce((s, p) => s + p.precio, 0);

  async function pedir() {
    if (pedibles.length === 0) return;
    if (!api) {
      window.open(enlaceWhatsApp(mensajePedido(pedibles)), "_blank", "noopener");
      return;
    }
    setEstado({ paso: "pidiendo" });
    try {
      const res = await fetch(`${api}/reservas/pedido`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigos: pedibles.map((p) => p.codigo), llave: leerLlave() }),
        signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as {
        minutos?: number;
        apartadas?: { id: string; codigo: string; expiraEn: string }[];
        noDisponibles?: NoDisponible[];
        llave?: string;
        mensaje?: string;
      };
      if (res.status === 429 || res.status === 400) {
        setEstado({ paso: "error", mensaje: cuerpo.mensaje ?? "No pudimos hacer el pedido. Intenta de nuevo." });
        return;
      }
      if (!res.ok || !cuerpo.apartadas) throw new Error(`La API respondió ${res.status}`);

      guardarLlave(cuerpo.llave);
      const porCodigo = new Map(cuerpo.apartadas.map((a) => [a.codigo, a]));
      const codigosApartados = new Set(porCodigo.keys());
      const apartadas = pedibles.filter((p) => codigosApartados.has(p.codigo));
      const perdidas = pedibles.filter((p) => !codigosApartados.has(p.codigo));
      if (apartadas.length === 0) {
        setEstado({
          paso: "error",
          mensaje:
            perdidas.length === 1
              ? "Esta pieza ya no está disponible: alguien la apartó o se vendió hace un momento."
              : "Ninguna de estas piezas sigue disponible: alguien las apartó o se vendieron hace un momento.",
        });
        return;
      }
      // La reserva que vence primero es la que manda.
      const hasta = cuerpo.apartadas.map((a) => a.expiraEn).sort()[0] ?? null;
      const enlace = enlaceWhatsApp(mensajePedido(apartadas, { apartadas: true }));
      // Se recuerdan en el navegador: si el cliente se va sin escribir, al volver las encuentra como suyas.
      recordarReservas(
        apartadas.map((p) => {
          const a = porCodigo.get(p.codigo)!;
          return {
            id: a.id,
            codigo: p.codigo,
            nombre: p.nombre,
            precio: p.precio,
            categoria: p.categoria,
            estado: "ACTIVA" as const,
            expiraEn: new Date(a.expiraEn).toISOString(),
          };
        }),
      );
      setEstado({ paso: "listo", apartadas, perdidas, hasta, minutos: cuerpo.minutos ?? 30, enlace });
      carrito.quitarVarias(pedibles.map((p) => p.codigo));
      window.open(enlace, "_blank", "noopener");
    } catch {
      // La API no respondió: el pedido igual llega por WhatsApp, sin apartar.
      const enlace = enlaceWhatsApp(mensajePedido(pedibles));
      setEstado({ paso: "sin-reserva", enlace });
      window.open(enlace, "_blank", "noopener");
    }
  }

  if (estado.paso === "listo") {
    return (
      <div className="mt-8 max-w-2xl space-y-4">
        <div role="status" className="rounded-2xl border border-oro/50 bg-oro/10 p-5">
          <p className="flex items-center gap-2 font-medium text-marfil">
            <Sparkles size={18} className="text-oro" aria-hidden="true" />
            {estado.apartadas.length === 1 ? "¡Te apartamos la pieza!" : `¡Te apartamos las ${estado.apartadas.length} piezas!`}
          </p>
          <p className="mt-1 text-sm text-marfil/85">
            {estado.apartadas.length === 1 ? "Es tuya" : "Son tuyas"}
            {estado.hasta ? (
              <>
                {" "}
                hasta las <strong>{formatearHora(estado.hasta)}</strong>
              </>
            ) : null}{" "}
            ({estado.minutos} minutos). Escríbenos por WhatsApp para acordar el pago y la entrega.
          </p>
          <ul className="mt-3 space-y-1 text-sm text-marfil">
            {estado.apartadas.map((p) => (
              <li key={p.codigo}>
                · {p.nombre} <span className="font-mono text-humo">#{p.codigo}</span> — {formatearPrecio(p.precio)}
              </li>
            ))}
          </ul>
          <a href={estado.enlace} target="_blank" rel="noopener noreferrer" className={`${claseBoton} mt-4`}>
            <IconoWhatsApp className="h-5 w-5" /> Abrir WhatsApp
          </a>
          <p className="mt-2 text-xs text-humo">
            Si WhatsApp no se abrió solo, toca el botón. Si sales de la página, tus piezas apartadas te esperan aquí en el
            carrito.
          </p>
        </div>
        {estado.perdidas.length > 0 && (
          <div role="alert" className="rounded-2xl border border-zafiro/50 bg-zafiro/10 p-4 text-sm">
            <p className="flex items-center gap-2 font-medium text-marfil">
              <Clock size={18} aria-hidden="true" />
              {estado.perdidas.length === 1 ? "Una pieza ya no estaba disponible" : "Algunas piezas ya no estaban disponibles"}
            </p>
            <p className="mt-1 text-humo">
              {estado.perdidas.map((p) => p.nombre).join(", ")}: alguien la apartó o se vendió hace un momento. No va en tu
              pedido.
            </p>
          </div>
        )}
        <Link href="/catalogo" className="inline-block text-sm text-oro hover:underline">
          Seguir viendo piezas →
        </Link>
      </div>
    );
  }

  if (!carrito.listo) return <div className="mt-8 h-40 animate-pulse rounded-2xl bg-carbon" aria-hidden="true" />;

  if (carrito.piezas.length === 0) {
    if (mias.length > 0) return <PiezasApartadas api={api} />;
    return (
      <div className="mt-8 rounded-2xl border border-borde bg-carbon p-8 text-center">
        <ShoppingBag size={32} className="mx-auto text-oro" aria-hidden="true" />
        <p className="mt-3 font-medium text-marfil">Tu carrito está vacío</p>
        <p className="mt-1 text-sm text-humo">
          Agrega las piezas que te gusten y pídelas todas juntas en un solo mensaje de WhatsApp.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-4 text-sm">
          <Link href="/catalogo" className="text-oro hover:underline">
            Ver el catálogo →
          </Link>
          {deseos.piezas.length > 0 && (
            <Link href="/deseos" className="text-oro hover:underline">
              Tu lista de deseos ({deseos.piezas.length}) →
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
    <PiezasApartadas api={api} />
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
      <ul className="divide-y divide-borde rounded-2xl border border-borde bg-carbon">
        {carrito.piezas.map((p) => {
          const esMia = mias.some((m) => m.codigo === p.codigo);
          const aviso = esMia ? "Ya la tienes apartada tú" : textoEstado[estados[p.codigo] as EstadoEnVivo];
          const fuera = perdida(p.codigo);
          return (
            <li key={p.codigo} className="flex gap-4 p-4">
              <Link href={`/pieza/${p.codigo}`} className="shrink-0">
                <FotoPieza pieza={p} ancho={96} className={`h-20 w-20 rounded-xl ${fuera ? "opacity-50 grayscale" : ""}`} />
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/pieza/${p.codigo}`} className="line-clamp-1 font-medium text-marfil hover:text-oro">
                  {p.nombre}
                </Link>
                <p className="text-xs text-humo">
                  {p.categoria.nombre} · <span className="font-mono">#{p.codigo}</span>
                </p>
                <p className={fuera ? "mt-1 text-humo line-through" : "mt-1 font-display text-lg text-oro"}>
                  {formatearPrecio(p.precio)}
                </p>
                {aviso && <p className={`mt-1 text-xs ${esMia ? "text-oro" : "text-zafiro"}`}>{aviso}</p>}
              </div>
              <button
                type="button"
                onClick={() => carrito.quitar(p.codigo)}
                aria-label={`Quitar ${p.nombre} del carrito`}
                className="self-start rounded-md p-2 text-humo transition hover:text-marfil"
              >
                <Trash2 size={18} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>

      <aside className="h-fit rounded-2xl border border-borde bg-carbon p-5 lg:sticky lg:top-24">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-humo">
            {pedibles.length} {pedibles.length === 1 ? "pieza" : "piezas"}
          </span>
          <span className="font-display text-2xl text-oro">{formatearPrecio(total)}</span>
        </div>
        <p className="mt-1 text-xs text-humo">El envío y la forma de pago se acuerdan por WhatsApp.</p>
        <button
          type="button"
          onClick={pedir}
          disabled={estado.paso === "pidiendo" || pedibles.length === 0}
          aria-busy={estado.paso === "pidiendo"}
          className={`${claseBoton} mt-5 w-full py-4 text-base disabled:opacity-60`}
        >
          <IconoWhatsApp className="h-5 w-5" />
          {estado.paso === "pidiendo" ? "Apartándolas para ti…" : "Hacer el pedido"}
        </button>
        {estado.paso === "error" && (
          <p role="alert" className="mt-3 text-sm text-marfil">
            {estado.mensaje}
          </p>
        )}
        {estado.paso === "sin-reserva" ? (
          <p className="mt-3 text-xs text-humo">
            No pudimos apartarlas automáticamente, pero tu pedido llega igual.{" "}
            <a href={estado.enlace} target="_blank" rel="noopener noreferrer" className="text-oro underline">
              Abrir WhatsApp
            </a>
          </p>
        ) : (
          <p className="mt-3 text-xs text-humo">
            {api ? `Te las apartamos unos minutos y se abre` : "Se abre"} WhatsApp con todas las piezas ya escritas.
            Máximo {carrito.maximo} piezas por pedido.
          </p>
        )}
      </aside>
    </div>
    </>
  );
}
