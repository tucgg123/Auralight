import { sitio } from "./config";
import { formatearPrecio } from "./formato";
import type { Promocion } from "./tipos";

/** Mensaje de WhatsApp para pedir un combo o preguntar por una promo. */
export function mensajePromocion(p: Promocion) {
  const enlace = `${sitio.url}/promos#${p.id}`;
  if (p.tipo === "PROMO" || p.piezas.length === 0) {
    return `Hola Auralight, me interesa la promo «${p.titulo}»${p.precio ? ` (${formatearPrecio(p.precio)})` : ""}. ¿Cómo funciona?\n${enlace}`;
  }
  const lineas = p.piezas.map((x) => `• ${x.categoria.articulo} ${x.categoria.singular} #${x.codigo} (${x.nombre})`);
  const precio = p.precio ?? p.precioNormal ?? 0;
  return `Hola Auralight, quiero el combo «${p.titulo}» por ${formatearPrecio(precio)}:\n${lineas.join("\n")}\n¿Sigue disponible?\n${enlace}`;
}

/** Ahorro del combo frente a comprar las piezas por separado (0 si no hay ahorro). */
export function ahorroDe(p: Pick<Promocion, "precio" | "precioNormal">) {
  if (p.precio === null || p.precioNormal === null) return 0;
  return Math.max(0, p.precioNormal - p.precio);
}

/** Foto de Cloudinary recortada en formato horizontal (portadas de publicaciones). */
export function fotoAncha(url: string, ancho: number, proporcion = 16 / 9) {
  return url.replace("/image/upload/", `/image/upload/f_auto,q_auto,c_fill,g_auto,w_${ancho},h_${Math.round(ancho / proporcion)}/`);
}

/** Separa el texto de una publicación en párrafos (una línea en blanco entre ellos). */
export function parrafos(texto: string) {
  return texto
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}
