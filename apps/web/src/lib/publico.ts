import type { Publico } from "./tipos";

export const publicos: { valor: Publico; texto: string; corto: string }[] = [
  { valor: "HOMBRE", texto: "Hombre", corto: "Él" },
  { valor: "MUJER", texto: "Mujer", corto: "Ella" },
  { valor: "UNISEX", texto: "Unisex", corto: "Unisex" },
];

export const textoPublico = (p: Publico) => publicos.find((x) => x.valor === p)?.texto ?? "Unisex";

/** El filtro «Hombre» o «Mujer» también muestra las piezas unisex. */
export function paraPublico(pieza: { publico: Publico }, filtro?: string) {
  if (!filtro) return true;
  if (filtro === "UNISEX") return pieza.publico === "UNISEX";
  return pieza.publico === filtro || pieza.publico === "UNISEX";
}
