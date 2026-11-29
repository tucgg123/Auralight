import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { calcularEstadisticas, type Periodo } from "./calculo";

@Injectable()
export class EstadisticasService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Una tienda de piezas únicas vende decenas de piezas al mes, no miles:
   * se leen las ventas y se agrupan en memoria, lo que deja el cálculo simple y probado.
   */
  async obtener(periodo: Periodo, ahora = new Date()) {
    const [ventas, disponibles, reservadas, ocultas] = await Promise.all([
      this.prisma.venta.findMany({
        select: {
          fecha: true,
          precioFinal: true,
          canal: true,
          producto: {
            select: { precio: true, creadoEn: true, publico: true, categoria: { select: { slug: true, nombre: true } } },
          },
          feria: { select: { id: true, nombre: true, fecha: true } },
        },
        orderBy: { fecha: "asc" },
      }),
      // Una reserva vencida cuenta como disponible aunque el cron aún no la haya liberado (vencimiento perezoso).
      this.prisma.producto.aggregate({
        where: { OR: [{ estado: "DISPONIBLE" }, { estado: "RESERVADA", reservadoHasta: { lt: ahora } }] },
        _count: true,
        _sum: { precio: true },
      }),
      this.prisma.producto.count({
        where: { estado: "RESERVADA", OR: [{ reservadoHasta: null }, { reservadoHasta: { gte: ahora } }] },
      }),
      this.prisma.producto.count({ where: { estado: "OCULTA" } }),
    ]);

    return calcularEstadisticas(
      ventas,
      { disponibles: disponibles._count, valorDisponible: disponibles._sum.precio ?? 0, reservadas, ocultas },
      periodo,
      ahora,
    );
  }
}
