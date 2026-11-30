/** Una pieza que acaba de quedar apartada. */
export interface PiezaAvisada {
  codigo: string;
  nombre: string;
  precio: number;
}

/** Lo que recibe el service worker del panel (public/admin-sw.js) y muestra como notificación. */
export interface ContenidoAviso {
  titulo: string;
  cuerpo: string;
  /** Página del panel que se abre al tocar el aviso. */
  url: string;
  /** Avisos con la misma etiqueta se reemplazan en vez de amontonarse. */
  etiqueta: string;
}

const pesos = (n: number) => `$ ${n.toLocaleString("es-CO")}`;

/**
 * Arma el texto del aviso. Sirve igual para «Lo quiero» (una pieza) y para un pedido
 * del carrito (varias piezas en una sola reserva): siempre es un único aviso.
 */
export function mensajeReserva(piezas: PiezaAvisada[], minutos?: number): ContenidoAviso {
  const tiempo = minutos ? ` · apartada ${minutos} min` : "";
  const etiqueta = `reserva-${piezas.map((p) => p.codigo).join("-")}`;

  if (piezas.length === 1) {
    const [p] = piezas;
    return {
      titulo: `Nueva reserva: ${p.nombre}`,
      cuerpo: `${p.codigo} · ${pesos(p.precio)}${tiempo}`,
      url: "/admin/reservas",
      etiqueta,
    };
  }

  const total = piezas.reduce((s, p) => s + p.precio, 0);
  const nombres =
    piezas.length <= 3
      ? piezas.map((p) => p.nombre).join(", ")
      : `${piezas
          .slice(0, 2)
          .map((p) => p.nombre)
          .join(", ")} y ${piezas.length - 2} más`;
  return {
    titulo: `Nuevo pedido: ${piezas.length} piezas apartadas`,
    cuerpo: `${nombres} · Total ${pesos(total)}${tiempo.replace("apartada", "apartadas")}`,
    url: "/admin/reservas",
    etiqueta,
  };
}

/** El cliente canceló su reserva desde la tienda: la pieza volvió al catálogo. */
export function mensajeCancelacion(pieza: PiezaAvisada): ContenidoAviso {
  return {
    titulo: `Reserva cancelada: ${pieza.nombre}`,
    cuerpo: `${pieza.codigo} · El cliente la soltó desde la tienda. Ya está disponible de nuevo.`,
    url: "/admin/reservas",
    etiqueta: `cancelada-${pieza.codigo}`,
  };
}

/** Nombre amable del dispositivo a partir del navegador, para la lista del panel. */
export function nombreDispositivo(userAgent = "") {
  if (/iPhone/i.test(userAgent)) return "iPhone";
  if (/iPad/i.test(userAgent)) return "iPad";
  if (/Android/i.test(userAgent)) return "Celular Android";
  if (/Macintosh|Mac OS X/i.test(userAgent)) return "Mac";
  if (/Windows/i.test(userAgent)) return "Computador Windows";
  return "Dispositivo";
}
