import type { Publico } from "@/lib/tipos";
import type { Canal } from "./api";

export type Periodo = "mes" | "3meses" | "anio" | "todo";

export const periodos: { valor: Periodo; texto: string; comparacion: string }[] = [
  { valor: "mes", texto: "Este mes", comparacion: "el mes pasado" },
  { valor: "3meses", texto: "3 meses", comparacion: "los 3 meses anteriores" },
  { valor: "anio", texto: "12 meses", comparacion: "los 12 meses anteriores" },
  { valor: "todo", texto: "Todo", comparacion: "" },
];

interface Grupo {
  ingresos: number;
  piezas: number;
}

export interface Estadisticas {
  periodo: Periodo;
  desde: string | null;
  resumen: {
    ingresos: number;
    piezas: number;
    ticketPromedio: number;
    descuentos: number;
    diasParaVender: number | null;
  };
  anterior: Grupo | null;
  porMes: ({ mes: string } & Grupo)[];
  porCanal: ({ canal: Canal } & Grupo)[];
  porCategoria: ({ slug: string; nombre: string } & Grupo)[];
  porPublico: ({ publico: Publico } & Grupo)[];
  porFeria: ({ id: string; nombre: string; fecha: string } & Grupo)[];
  inventario: { disponibles: number; valorDisponible: number; reservadas: number; ocultas: number };
}
