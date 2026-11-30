import type { Acento, Categoria, Pieza } from "./tipos";

/** Máximo de piezas por pedido del carrito (igual al límite de la API). */
export const MAX_CARRITO = 6;
export const MAX_DESEOS = 30;

/** Copia mínima de una pieza que se guarda en el navegador (carrito y lista de deseos). */
export interface PiezaGuardada {
  codigo: string;
  nombre: string;
  precio: number;
  categoria: Categoria;
  /** Solo la foto principal (o vacío: se muestra la ilustración). */
  imagenes: string[];
  acento: Acento;
}


export function aGuardada(p: Pieza): PiezaGuardada {
  return {
    codigo: p.codigo,
    nombre: p.nombre,
    precio: p.precio,
    categoria: p.categoria,
    imagenes: p.imagenes.slice(0, 1),
    acento: p.acento,
  };
}
