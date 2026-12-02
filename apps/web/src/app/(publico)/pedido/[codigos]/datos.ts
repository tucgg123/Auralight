import { piezaPorCodigo } from "@/lib/datos";
import { codigosDePedido } from "@/lib/formato";
import type { Pieza } from "@/lib/tipos";

/** Las piezas del pedido, en el orden del mensaje. Las que ya no existen se omiten. */
export async function piezasDelPedido(segmento: string): Promise<Pieza[]> {
  const piezas = await Promise.all(codigosDePedido(segmento).map((c) => piezaPorCodigo(c)));
  return piezas.filter((p): p is Pieza => Boolean(p));
}
