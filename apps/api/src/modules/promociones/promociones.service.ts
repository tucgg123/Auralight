import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { hoyEnColombia } from "../ferias/ferias.service";
import { CloudinaryService } from "../imagenes/cloudinary.service";
import { reservaVencida } from "../productos/productos.repository";
import type { ActualizarPromocionDto, CrearPromocionDto } from "./dto/promocion.dto";

const incluir = {
  piezas: {
    orderBy: { orden: "asc" },
    include: {
      producto: {
        include: { categoria: true, imagenes: { orderBy: { orden: "asc" }, take: 1 } },
      },
    },
  },
} satisfies Prisma.PromocionInclude;

type PromocionCompleta = Prisma.PromocionGetPayload<{ include: typeof incluir }>;

const aFecha = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`);

/**
 * Un combo solo se puede pedir si todas sus piezas siguen a la venta: como cada pieza es única,
 * si una se vende (u oculta) el combo deja de verse en la tienda solo, sin que haya que acordarse de quitarlo.
 */
export function comboVigente(estados: string[]) {
  return estados.every((e) => e === "DISPONIBLE" || e === "RESERVADA");
}

@Injectable()
export class PromocionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  /** Lo que ve el cliente: activas, sin vencer y con todas sus piezas a la venta. */
  async publicas(ahora = new Date()) {
    const lista = await this.prisma.promocion.findMany({
      where: { activa: true, OR: [{ venceEn: null }, { venceEn: { gte: hoyEnColombia(ahora) } }] },
      orderBy: { creadaEn: "desc" },
      include: incluir,
    });
    return lista
      .map((p) => this.aRespuesta(p, ahora))
      .filter((p) => p.vigente)
      .map(({ vigente: _v, activa: _a, ...p }) => p);
  }

  async todas() {
    const lista = await this.prisma.promocion.findMany({ orderBy: { creadaEn: "desc" }, include: incluir });
    return lista.map((p) => this.aRespuesta(p));
  }

  async crear(dto: CrearPromocionDto) {
    await this.validar(dto.tipo, dto.piezas ?? [], dto.imagenPublicId);
    const p = await this.prisma.promocion.create({
      data: {
        tipo: dto.tipo,
        titulo: dto.titulo,
        descripcion: dto.descripcion ?? "",
        precio: dto.precio ?? null,
        imagenPublicId: dto.imagenPublicId ?? null,
        activa: dto.activa ?? true,
        venceEn: dto.venceEn ? aFecha(dto.venceEn) : null,
        piezas: { create: (dto.piezas ?? []).map((productoId, orden) => ({ productoId, orden })) },
      },
      include: incluir,
    });
    return this.aRespuesta(p);
  }

  async actualizar(id: string, dto: ActualizarPromocionDto) {
    const actual = await this.obtener(id);
    const tipo = dto.tipo ?? actual.tipo;
    const piezas = dto.piezas ?? actual.piezas.map((x) => x.productoId);
    // Al editar, las piezas que ya estaban pueden haberse vendido: solo se revisan las nuevas.
    const nuevas = piezas.filter((pid) => !actual.piezas.some((x) => x.productoId === pid));
    await this.validar(tipo, piezas, dto.imagenPublicId, nuevas);

    const p = await this.prisma.$transaction(async (tx) => {
      if (dto.piezas) {
        await tx.promocionPieza.deleteMany({ where: { promocionId: id } });
        await tx.promocionPieza.createMany({ data: dto.piezas.map((productoId, orden) => ({ promocionId: id, productoId, orden })) });
      }
      return tx.promocion.update({
        where: { id },
        data: {
          tipo: dto.tipo,
          titulo: dto.titulo,
          descripcion: dto.descripcion,
          precio: dto.precio,
          imagenPublicId: dto.imagenPublicId,
          activa: dto.activa,
          venceEn: dto.venceEn === null ? null : dto.venceEn ? aFecha(dto.venceEn) : undefined,
        },
        include: incluir,
      });
    });
    if (dto.imagenPublicId !== undefined && actual.imagenPublicId && actual.imagenPublicId !== dto.imagenPublicId) {
      void this.cloudinary.eliminar(actual.imagenPublicId);
    }
    return this.aRespuesta(p);
  }

  async eliminar(id: string) {
    const p = await this.obtener(id);
    await this.prisma.promocion.delete({ where: { id } });
    if (p.imagenPublicId) void this.cloudinary.eliminar(p.imagenPublicId);
  }

  private async obtener(id: string) {
    const p = await this.prisma.promocion.findUnique({ where: { id }, include: incluir });
    if (!p) throw new NotFoundException("La promoción no existe.");
    return p;
  }

  private async validar(tipo: string, piezas: string[], imagenPublicId?: string | null, revisar = piezas) {
    if (new Set(piezas).size !== piezas.length) throw new BadRequestException("Hay una pieza repetida en el combo.");
    if (tipo === "COMBO" && piezas.length < 2) throw new BadRequestException("Un combo necesita al menos 2 piezas.");
    if (imagenPublicId && !this.cloudinary.publicIdValido(imagenPublicId)) {
      throw new BadRequestException("La foto no es válida.");
    }
    if (revisar.length === 0) return;
    const encontradas = await this.prisma.producto.findMany({
      where: { id: { in: revisar } },
      select: { id: true, codigo: true, estado: true, reservadoHasta: true },
    });
    if (encontradas.length !== revisar.length) throw new BadRequestException("Alguna de las piezas ya no existe.");
    const noDisponible = encontradas.find((p) => p.estado === "VENDIDA" || p.estado === "OCULTA");
    if (noDisponible) {
      throw new BadRequestException(`La pieza #${noDisponible.codigo} no está a la venta; no se puede poner en un combo.`);
    }
  }

  private aRespuesta(p: PromocionCompleta, ahora = new Date()) {
    const piezas = p.piezas.map(({ producto: x }) => {
      const vencida = reservaVencida(x, ahora);
      const foto = x.imagenes[0];
      return {
        id: x.id,
        codigo: x.codigo,
        nombre: x.nombre,
        precio: x.precio,
        estado: vencida ? ("DISPONIBLE" as const) : x.estado,
        categoria: { slug: x.categoria.slug, nombre: x.categoria.nombre, singular: x.categoria.singular, articulo: x.categoria.articulo },
        foto: foto ? this.cloudinary.url(foto.publicId) : null,
      };
    });
    const vencida = p.venceEn !== null && p.venceEn < hoyEnColombia(ahora);
    return {
      id: p.id,
      tipo: p.tipo,
      titulo: p.titulo,
      descripcion: p.descripcion,
      precio: p.precio,
      /** Lo que costarían las piezas por separado (para mostrar el ahorro). */
      precioNormal: piezas.length ? piezas.reduce((s, x) => s + x.precio, 0) : null,
      imagenPublicId: p.imagenPublicId,
      imagen: p.imagenPublicId ? this.cloudinary.url(p.imagenPublicId) : null,
      activa: p.activa,
      venceEn: p.venceEn,
      creadaEn: p.creadaEn,
      piezas,
      /** false si está pausada, vencida o alguna pieza ya no está a la venta. */
      // Si borraron una pieza del combo y quedó solo una, ya no es combo.
      vigente: p.activa && !vencida && (p.tipo !== "COMBO" || piezas.length >= 2) && comboVigente(piezas.map((x) => x.estado)),
    };
  }
}
