import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Publico } from "@/lib/tipos";
import { COOKIE_ACCESO, urlApi } from "./sesion";

export class ErrorApi extends Error {
  constructor(
    public status: number,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

/**
 * Llama a un endpoint de administración con el token de la sesión.
 * El navegador nunca ve el token: vive en una cookie httpOnly y solo el servidor de Next.js lo usa.
 */
export async function apiAdmin<T = unknown>(ruta: string, init: RequestInit = {}): Promise<T> {
  const base = urlApi();
  if (!base) throw new ErrorApi(503, "El panel necesita la API. Configura API_URL.");
  const token = (await cookies()).get(COOKIE_ACCESO)?.value;
  if (!token) redirect("/admin/login");

  const res = await fetch(`${base}${ruta}`, {
    ...init,
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...init.headers, Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) redirect("/admin/login?vencida=1");
  if (res.status === 204) return undefined as T;
  const cuerpo = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = (cuerpo as { mensaje?: string | string[] }).mensaje;
    throw new ErrorApi(res.status, Array.isArray(m) ? m.join(" ") : (m ?? "Error de la API"));
  }
  return cuerpo as T;
}

// ---- Tipos de las respuestas de administración ----

export type EstadoPieza = "DISPONIBLE" | "RESERVADA" | "VENDIDA" | "OCULTA";
export type Canal = "WEB" | "FERIA" | "WHATSAPP" | "INSTAGRAM" | "OTRO";

export interface PiezaAdmin {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  material: string;
  precio: number;
  estado: EstadoPieza;
  publico: Publico;
  categoria: { slug: string; nombre: string; singular: string; articulo: string };
  imagenes: { id: string; publicId: string; url: string | null }[];
  creadoEn: string;
  actualizadoEn: string;
  venta: null | {
    id: string;
    fecha: string;
    canal: Canal;
    precioFinal: number;
    feria: { id: string; nombre: string } | null;
  };
  /** Reserva vigente (activa o confirmada). */
  reserva?: null | { id: string; estado: "ACTIVA" | "CONFIRMADA"; creadaEn: string; expiraEn: string | null };
}

export type EstadoReserva = "ACTIVA" | "CONFIRMADA" | "VENCIDA" | "CANCELADA" | "CONVERTIDA";

export interface ReservaAdmin {
  id: string;
  estado: EstadoReserva;
  creadaEn: string;
  /** null si está confirmada: no vence. */
  expiraEn: string | null;
  producto: { id: string; codigo: string; nombre: string; precio: number; estado: EstadoPieza; foto: string | null };
}

export interface ResumenVentas {
  cantidad: number;
  total: number;
  porCanal: { canal: Canal; cantidad: number; total: number }[];
}

export interface CategoriaAdmin {
  id: number;
  nombre: string;
  slug: string;
  singular: string;
  articulo: string;
  prefijoCodigo: string;
  consecutivo: number;
  orden: number;
  _count: { productos: number };
}

export interface FeriaAdmin {
  id: string;
  nombre: string;
  lugar: string;
  fecha: string;
  horario: string | null;
  _count: { ventas: number };
  /** Suma de lo vendido en la feria (puede faltar si la API es anterior a la Fase 2). */
  totalVendido?: number;
}

export interface VentaAdmin {
  id: string;
  fecha: string;
  canal: Canal;
  precioFinal: number;
  producto: { id: string; codigo: string; nombre: string; precio: number };
  feria: { id: string; nombre: string } | null;
}

export interface FirmaSubida {
  cloudName: string;
  apiKey: string;
  folder: string;
  timestamp: number;
  signature: string;
  urlSubida: string;
}

export interface EstadoAvisos {
  /** false si la API no tiene las claves VAPID configuradas. */
  activos: boolean;
  clavePublica: string | null;
  dispositivos: { id: string; dispositivo: string; creadaEn: string; ultimoAviso: string | null }[];
}

export interface PromocionAdmin {
  id: string;
  tipo: "COMBO" | "PROMO";
  titulo: string;
  descripcion: string;
  precio: number | null;
  precioNormal: number | null;
  imagenPublicId: string | null;
  imagen: string | null;
  activa: boolean;
  venceEn: string | null;
  creadaEn: string;
  piezas: {
    id: string;
    codigo: string;
    nombre: string;
    precio: number;
    estado: EstadoPieza;
    foto: string | null;
  }[];
  /** false si está pausada, vencida o alguna pieza ya no está a la venta. */
  vigente: boolean;
}

export interface PublicacionAdmin {
  id: string;
  slug: string;
  titulo: string;
  resumen: string;
  contenido: string;
  imagen: string | null;
  imagenPublicId: string | null;
  publicada: boolean;
  publicadaEn: string | null;
  creadaEn: string;
  actualizadaEn: string;
}
