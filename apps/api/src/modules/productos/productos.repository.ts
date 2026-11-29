import { Injectable } from "@nestjs/common";
import { EstadoProducto, Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { formatearCodigo } from "./codigo";

export const incluirProducto = {
  categoria: { select: { slug: true, nombre: true, singular: true, articulo: true } },
  imagenes: { orderBy: { orden: "asc" }, select: { id: true, publicId: true, orden: true } },
  venta: {
    select: { id: true, fecha: true, canal: true, precioFinal: true, feria: { select: { id: true, nombre: true } } },
  },
  /** La reserva vigente, si hay (a lo sumo una por pieza). */
  reservas: {
    where: { estado: { in: ["ACTIVA", "CONFIRMADA"] } },
    orderBy: { creadaEn: "desc" },
    take: 1,
    select: { id: true, estado: true, expiraEn: true, creadaEn: true },
  },
} satisfies Prisma.ProductoInclude;

export type ProductoCompleto = Prisma.ProductoGetPayload<{ include: typeof incluirProducto }>;

export interface Filtro {
  estados: EstadoProducto[];
  categoria?: string;
  publico?: "HOMBRE" | "MUJER" | "UNISEX";
  precioMin?: number;
  precioMax?: number;
  q?: string;
  orden?: "recientes" | "precio-asc" | "precio-desc" | "vendidas";
}

/** Una pieza reservada cuyo tiempo ya pasó cuenta como disponible (vencimiento perezoso). */
export function reservaVencida(p: { estado: EstadoProducto; reservadoHasta: Date | null }, ahora = new Date()) {
  return p.estado === "RESERVADA" && p.reservadoHasta !== null && p.reservadoHasta < ahora;
}

/**
 * Filtro por estado que respeta el vencimiento perezoso: pedir DISPONIBLE incluye las reservadas
 * vencidas, y pedir solo RESERVADA las excluye. Así funciona aunque el cron no haya pasado.
 */
export function condicionEstados(estados: EstadoProducto[], ahora: Date): Prisma.ProductoWhereInput {
  const disponible = estados.includes("DISPONIBLE");
  const reservada = estados.includes("RESERVADA");
  const otros = estados.filter((e) => e !== "DISPONIBLE" && e !== "RESERVADA");
  const o: Prisma.ProductoWhereInput[] = [];
  if (otros.length) o.push({ estado: { in: otros } });
  if (disponible) o.push({ estado: "DISPONIBLE" });
  if (disponible && reservada) o.push({ estado: "RESERVADA" });
  else if (disponible) o.push({ estado: "RESERVADA", reservadoHasta: { lt: ahora } });
  else if (reservada) o.push({ estado: "RESERVADA", OR: [{ reservadoHasta: null }, { reservadoHasta: { gte: ahora } }] });
  return { OR: o };
}

/** Único lugar de este módulo que habla con la base de datos. */
@Injectable()
export class ProductosRepository {
  constructor(private readonly prisma: PrismaService) {}

  listar(f: Filtro, ahora = new Date()): Promise<ProductoCompleto[]> {
    const where: Prisma.ProductoWhereInput = {
      AND: [condicionEstados(f.estados, ahora)],
      ...(f.categoria && { categoria: { slug: f.categoria } }),
      ...(f.publico && { publico: { in: f.publico === "UNISEX" ? ["UNISEX"] : [f.publico, "UNISEX"] } }),
      ...((f.precioMin !== undefined || f.precioMax !== undefined) && {
        precio: { gte: f.precioMin, lte: f.precioMax },
      }),
      ...(f.q && {
        OR: [
          { nombre: { contains: f.q, mode: "insensitive" } },
          { codigo: { contains: f.q, mode: "insensitive" } },
          { material: { contains: f.q, mode: "insensitive" } },
        ],
      }),
    };
    const orderBy: Prisma.ProductoOrderByWithRelationInput[] =
      f.orden === "precio-asc"
        ? [{ precio: "asc" }]
        : f.orden === "precio-desc"
          ? [{ precio: "desc" }]
          : f.orden === "vendidas"
            ? [{ venta: { fecha: "desc" } }, { actualizadoEn: "desc" }]
            : [{ creadoEn: "desc" }];
    return this.prisma.producto.findMany({ where, orderBy, include: incluirProducto });
  }

  porCodigo(codigo: string) {
    return this.prisma.producto.findUnique({ where: { codigo: codigo.toUpperCase() }, include: incluirProducto });
  }

  porId(id: string) {
    return this.prisma.producto.findUnique({ where: { id }, include: incluirProducto });
  }

  categoriaPorSlug(slug: string) {
    return this.prisma.categoria.findUnique({ where: { slug } });
  }

  /**
   * Crea la pieza con un código nuevo. El consecutivo se incrementa de forma atómica
   * dentro de la transacción, así dos piezas creadas a la vez nunca comparten código.
   */
  crear(datos: {
    nombre: string;
    material: string;
    precio: number;
    descripcion: string;
    categoriaId: number;
    publico?: "HOMBRE" | "MUJER" | "UNISEX";
  }) {
    return this.prisma.$transaction(async (tx) => {
      const cat = await tx.categoria.update({
        where: { id: datos.categoriaId },
        data: { consecutivo: { increment: 1 } },
      });
      return tx.producto.create({
        data: { ...datos, codigo: formatearCodigo(cat.prefijoCodigo, cat.consecutivo) },
        include: incluirProducto,
      });
    });
  }

  actualizar(id: string, datos: Prisma.ProductoUncheckedUpdateInput) {
    return this.prisma.producto.update({ where: { id }, data: datos, include: incluirProducto });
  }

  /**
   * Cambia el estado solo si la pieza no está vendida y cancela su reserva vigente, si tenía.
   * Devuelve cuántas filas cambió (0 o 1).
   */
  cambiarEstadoSiNoVendida(id: string, estado: "DISPONIBLE" | "OCULTA") {
    return this.prisma.$transaction(async (tx) => {
      const r = await tx.producto.updateMany({
        where: { id, estado: { not: "VENDIDA" } },
        data: { estado, reservadoHasta: null },
      });
      if (r.count > 0) {
        await tx.reserva.updateMany({
          where: { productoId: id, estado: { in: ["ACTIVA", "CONFIRMADA"] } },
          data: { estado: "CANCELADA" },
        });
      }
      return r.count;
    });
  }

  eliminar(id: string) {
    return this.prisma.producto.delete({ where: { id } });
  }
}
