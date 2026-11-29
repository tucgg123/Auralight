import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import type { FiltroVentasDto, RegistrarVentaDto } from "./dto/venta.dto";

/** Medianoche en Colombia (UTC-5) del día dado, en UTC. */
const inicioDiaColombia = (dia: string) => new Date(`${dia.slice(0, 10)}T05:00:00Z`);
const DIA = 24 * 60 * 60 * 1000;

@Injectable()
export class VentasService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Marca la pieza como vendida y registra la venta en una sola transacción.
   * La actualización es condicional (solo si no estaba vendida) y además
   * VENTA.producto_id es único, así que una pieza nunca se vende dos veces.
   */
  async registrar(productoId: string, dto: RegistrarVentaDto, adminId?: string) {
    if (dto.canal !== "FERIA" && dto.feriaId) {
      throw new BadRequestException("Solo las ventas en feria llevan feria.");
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const producto = await tx.producto.findUnique({ where: { id: productoId } });
        if (!producto) throw new NotFoundException("La pieza no existe.");

        if (dto.feriaId && !(await tx.feria.findUnique({ where: { id: dto.feriaId } }))) {
          throw new BadRequestException("La feria no existe.");
        }

        const { count } = await tx.producto.updateMany({
          where: { id: productoId, estado: { not: "VENDIDA" } },
          data: { estado: "VENDIDA", reservadoHasta: null },
        });
        if (count === 0) throw new ConflictException("Esta pieza ya está vendida.");

        await tx.reserva.updateMany({
          where: { productoId, estado: { in: ["ACTIVA", "CONFIRMADA"] } },
          data: { estado: "CONVERTIDA" },
        });

        return tx.venta.create({
          data: {
            productoId,
            canal: dto.canal,
            feriaId: dto.feriaId,
            precioFinal: dto.precioFinal ?? producto.precio,
            registradaPor: adminId,
          },
          include: { feria: { select: { id: true, nombre: true } } },
        });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2002" || e.code === "P2034")) {
        throw new ConflictException("Esta pieza ya está vendida.");
      }
      throw e;
    }
  }

  /** Deshace una venta registrada por error: la pieza vuelve a estar disponible. */
  async deshacer(productoId: string) {
    return this.prisma.$transaction(async (tx) => {
      const venta = await tx.venta.findUnique({ where: { productoId } });
      if (!venta) throw new NotFoundException("Esta pieza no tiene una venta registrada.");
      await tx.venta.delete({ where: { productoId } });
      await tx.producto.update({ where: { id: productoId }, data: { estado: "DISPONIBLE" } });
    });
  }

  private where(f: FiltroVentasDto): Prisma.VentaWhereInput {
    return {
      canal: f.canal,
      feriaId: f.feriaId,
      fecha: {
        gte: f.desde ? inicioDiaColombia(f.desde) : undefined,
        lt: f.hasta ? new Date(inicioDiaColombia(f.hasta).getTime() + DIA) : undefined,
      },
    };
  }

  async resumen(f: FiltroVentasDto = {}) {
    const grupos = await this.prisma.venta.groupBy({
      by: ["canal"],
      where: this.where(f),
      _count: { _all: true },
      _sum: { precioFinal: true },
    });
    const porCanal = grupos
      .map((g) => ({ canal: g.canal, cantidad: g._count._all, total: g._sum.precioFinal ?? 0 }))
      .sort((a, b) => b.total - a.total);
    return {
      cantidad: porCanal.reduce((s, g) => s + g.cantidad, 0),
      total: porCanal.reduce((s, g) => s + g.total, 0),
      porCanal,
    };
  }

  listar(f: FiltroVentasDto = {}) {
    return this.prisma.venta.findMany({
      where: this.where(f),
      orderBy: { fecha: "desc" },
      take: f.limite ?? 100,
      include: {
        producto: { select: { id: true, codigo: true, nombre: true, precio: true } },
        feria: { select: { id: true, nombre: true } },
      },
    });
  }
}
