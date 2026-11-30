import { Injectable } from "@nestjs/common";
import type { EstadoReserva, Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

const VIGENTES: EstadoReserva[] = ["ACTIVA", "CONFIRMADA"];

export const incluirReserva = {
  producto: {
    select: {
      id: true,
      codigo: true,
      nombre: true,
      precio: true,
      estado: true,
      imagenes: { orderBy: { orden: "asc" }, take: 1, select: { publicId: true } },
    },
  },
} satisfies Prisma.ReservaInclude;

export type ReservaCompleta = Prisma.ReservaGetPayload<{ include: typeof incluirReserva }>;

/** Error interno para deshacer una transacción y avisar al servicio por qué. */
export class Rechazo extends Error {
  constructor(public motivo: "ocupada" | "no-vigente" | "no-disponible") {
    super(motivo);
  }
}

/**
 * Único lugar del módulo que habla con la base de datos.
 *
 * Orden de bloqueo: en todas las transacciones se actualiza primero la fila del producto y
 * después las reservas. Así dos operaciones simultáneas nunca se esperan en círculo (deadlock).
 */
@Injectable()
export class ReservasRepository {
  constructor(private readonly prisma: PrismaService) {}

  productoPorCodigo(codigo: string) {
    return this.prisma.producto.findUnique({
      where: { codigo },
      select: { id: true, nombre: true, precio: true, estado: true, reservadoHasta: true },
    });
  }

  productosPorCodigos(codigos: string[]) {
    return this.prisma.producto.findMany({
      where: { codigo: { in: codigos } },
      select: { id: true, codigo: true, nombre: true, precio: true, estado: true },
    });
  }

  /** Reservas web activas de la misma persona, con su pieza (para no «chocar» con sus propias reservas). */
  activasDe(ipHash: string, ahora: Date) {
    return this.prisma.reserva.findMany({
      where: { ipHash, estado: "ACTIVA", expiraEn: { gt: ahora } },
      select: { productoId: true, expiraEn: true },
    });
  }

  /** Reservas web que siguen corriendo para la misma persona (por hash de IP). */
  contarActivasDe(ipHash: string, ahora: Date) {
    return this.prisma.reserva.count({ where: { ipHash, estado: "ACTIVA", expiraEn: { gt: ahora } } });
  }

  /**
   * Reserva atómica (sección 7 del plan). La actualización del producto solo ocurre si sigue
   * disponible o si su reserva ya venció. PostgreSQL bloquea la fila mientras tanto, así que
   * de dos peticiones simultáneas solo una cambia la fila; la otra ve count = 0.
   */
  reservar(productoId: string, ahora: Date, expiraEn: Date, ipHash: string) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.producto.updateMany({
        where: {
          id: productoId,
          OR: [{ estado: "DISPONIBLE" }, { estado: "RESERVADA", reservadoHasta: { lt: ahora } }],
        },
        data: { estado: "RESERVADA", reservadoHasta: expiraEn },
      });
      if (count === 0) throw new Rechazo("ocupada");

      // Si había una reserva anterior que venció sin que el cron la cerrara, se cierra ahora.
      await tx.reserva.updateMany({
        where: { productoId, estado: "ACTIVA" },
        data: { estado: "VENCIDA" },
      });
      return tx.reserva.create({ data: { productoId, expiraEn, ipHash } });
    });
  }

  porId(id: string) {
    return this.prisma.reserva.findUnique({ where: { id }, include: incluirReserva });
  }

  /**
   * Confirma o extiende una reserva vigente. `reservadoHasta = null` significa «apartada sin
   * vencimiento» (confirmada). Si la reserva ya no está vigente o la pieza se vendió, no cambia nada.
   */
  mantener(reserva: { id: string; productoId: string }, estado: "ACTIVA" | "CONFIRMADA", expiraEn: Date, reservadoHasta: Date | null) {
    return this.prisma.$transaction(async (tx) => {
      const p = await tx.producto.updateMany({
        where: { id: reserva.productoId, estado: "RESERVADA" },
        data: { reservadoHasta },
      });
      if (p.count === 0) throw new Rechazo("no-disponible");
      const r = await tx.reserva.updateMany({
        where: { id: reserva.id, estado: { in: VIGENTES } },
        data: { estado, expiraEn },
      });
      if (r.count === 0) throw new Rechazo("no-vigente");
    });
  }

  /** Cancela una reserva vigente y deja la pieza disponible. */
  liberar(reserva: { id: string; productoId: string }) {
    return this.prisma.$transaction(async (tx) => {
      await tx.producto.updateMany({
        where: { id: reserva.productoId, estado: "RESERVADA" },
        data: { estado: "DISPONIBLE", reservadoHasta: null },
      });
      const r = await tx.reserva.updateMany({
        where: { id: reserva.id, estado: { in: VIGENTES } },
        data: { estado: "CANCELADA" },
      });
      if (r.count === 0) throw new Rechazo("no-vigente");
    });
  }

  /**
   * Limpieza periódica: marca como VENCIDA cada reserva activa cuyo tiempo pasó y devuelve sus
   * piezas al catálogo. Es idempotente: correrla dos veces seguidas no cambia nada la segunda vez.
   * Las reservas confirmadas no vencen.
   */
  liberarVencidas(ahora: Date) {
    return this.prisma.$transaction(async (tx) => {
      const productos = await tx.producto.updateMany({
        where: { estado: "RESERVADA", reservadoHasta: { lt: ahora } },
        data: { estado: "DISPONIBLE", reservadoHasta: null },
      });
      const reservas = await tx.reserva.updateMany({
        where: { estado: "ACTIVA", expiraEn: { lt: ahora } },
        data: { estado: "VENCIDA" },
      });
      return { piezasLiberadas: productos.count, reservasVencidas: reservas.count };
    });
  }

  vigentes() {
    return this.prisma.reserva.findMany({
      where: { estado: { in: VIGENTES } },
      orderBy: { expiraEn: "asc" },
      include: incluirReserva,
    });
  }

  recientes(desde: Date, cantidad = 20) {
    return this.prisma.reserva.findMany({
      where: { estado: { in: ["VENCIDA", "CANCELADA", "CONVERTIDA"] }, creadaEn: { gte: desde } },
      orderBy: { creadaEn: "desc" },
      take: cantidad,
      include: incluirReserva,
    });
  }
}
