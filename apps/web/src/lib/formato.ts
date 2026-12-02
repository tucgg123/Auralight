import { sitio } from "./config";
import type { Pieza } from "./tipos";

const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

export function formatearPrecio(precio: number) {
  return cop.format(precio);
}

const fechaLarga = new Intl.DateTimeFormat("es-CO", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const fechaLargaBogota = new Intl.DateTimeFormat("es-CO", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Bogota",
});

/**
 * Fechas sin hora (ferias: "2026-12-12" o medianoche UTC) se muestran tal cual;
 * momentos exactos (una venta) se muestran en la hora de Colombia.
 */
export function formatearFecha(iso: string) {
  const soloDia = iso.length === 10 || iso.endsWith("T00:00:00.000Z") || iso.endsWith("T00:00:00Z");
  const texto = soloDia
    ? fechaLarga.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`))
    : fechaLargaBogota.format(new Date(iso));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function enlaceWhatsApp(texto: string) {
  return `https://wa.me/${sitio.whatsapp}?text=${encodeURIComponent(texto)}`;
}

export function mensajePieza(pieza: Pieza, { apartada = false } = {}) {
  const que = `${pieza.categoria.articulo} ${pieza.categoria.singular}`;
  const cierre = apartada ? "Acabo de apartar la pieza en la página." : "¿Sigue disponible?";
  return `Hola Auralight, quiero ${que} #${pieza.codigo} (${pieza.nombre}, ${formatearPrecio(
    pieza.precio,
  )}). ${cierre}\n${sitio.url}/pieza/${pieza.codigo}`;
}

export function mensajeAvisar(pieza: Pieza) {
  return `Hola Auralight, si se libera la pieza #${pieza.codigo} (${pieza.nombre}), ¿me avisan?`;
}

const horaBogota = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });

/** «3:40 p. m.», en la hora de Colombia. */
export function formatearHora(iso: string) {
  return horaBogota.format(new Date(iso));
}

/** Mensaje del carrito: todas las piezas en un solo WhatsApp. */
export function mensajePedido(
  piezas: { codigo: string; nombre: string; precio: number; categoria: { singular: string; articulo: string } }[],
  { apartadas = false } = {},
) {
  const lineas = piezas.map(
    (p) => `• ${p.categoria.articulo} ${p.categoria.singular} #${p.codigo} (${p.nombre}, ${formatearPrecio(p.precio)})`,
  );
  const total = piezas.reduce((s, p) => s + p.precio, 0);
  const una = piezas.length === 1;
  const cierre = apartadas
    ? una
      ? "Acabo de apartarla en la página."
      : "Acabo de apartarlas en la página."
    : una
      ? "¿Sigue disponible?"
      : "¿Siguen disponibles?";
  return `Hola Auralight, quiero ${una ? "esta pieza" : `estas ${piezas.length} piezas`}:\n${lineas.join("\n")}\nTotal: ${formatearPrecio(total)}\n${cierre}\n${enlaceFotosPedido(piezas.map((p) => p.codigo))}`;
}

/** Separador de códigos en la dirección del pedido. Los códigos («AN-12») nunca llevan «_». */
export const SEPARADOR_PEDIDO = "_";

/** Máximo de piezas que muestra la página del pedido (el carrito nunca debería pasar de esto). */
export const MAX_PIEZAS_PEDIDO = 12;

/**
 * Enlace con las fotos del pedido. WhatsApp no deja adjuntar fotos desde un enlace, pero sí muestra
 * la vista previa del primer enlace del mensaje: con una pieza es la página de la pieza (su foto);
 * con varias, la página del pedido, cuya vista previa junta las fotos de todas.
 */
export function enlaceFotosPedido(codigos: string[]) {
  if (codigos.length === 1) return `${sitio.url}/pieza/${codigos[0]}`;
  return `${sitio.url}/pedido/${codigos.slice(0, MAX_PIEZAS_PEDIDO).join(SEPARADOR_PEDIDO)}`;
}

/** Códigos válidos y sin repetir a partir del segmento de la dirección del pedido. */
export function codigosDePedido(segmento: string) {
  const codigos = decodeURIComponent(segmento)
    .split(SEPARADOR_PEDIDO)
    .map((c) => c.trim().toUpperCase())
    .filter((c) => /^[A-Z]{1,3}-\d{1,5}$/.test(c));
  return [...new Set(codigos)].slice(0, MAX_PIEZAS_PEDIDO);
}
