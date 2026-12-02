import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { Publicacion } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { slugDe } from "../categorias/categorias.service";
import { CloudinaryService } from "../imagenes/cloudinary.service";
import type { ActualizarPublicacionDto, CrearPublicacionDto } from "./dto/publicacion.dto";

/** Resumen automático: el comienzo del texto, cortado en una palabra completa. */
export function resumenDe(contenido: string, largo = 160) {
  const plano = contenido.replace(/\s+/g, " ").trim();
  if (plano.length <= largo) return plano;
  const corte = plano.slice(0, largo);
  return `${corte.slice(0, corte.lastIndexOf(" ") > 0 ? corte.lastIndexOf(" ") : largo).replace(/[,.;:]$/, "")}…`;
}

@Injectable()
export class PublicacionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async publicas() {
    const lista = await this.prisma.publicacion.findMany({
      where: { publicada: true },
      orderBy: { publicadaEn: "desc" },
      take: 60,
    });
    return lista.map((p) => this.aPublica(p, false));
  }

  async porSlug(slug: string) {
    const p = await this.prisma.publicacion.findUnique({ where: { slug } });
    if (!p || !p.publicada) throw new NotFoundException("La publicación no existe.");
    return this.aPublica(p, true);
  }

  async todas() {
    const lista = await this.prisma.publicacion.findMany({ orderBy: { creadaEn: "desc" } });
    return lista.map((p) => ({ ...this.aPublica(p, true), id: p.id, publicada: p.publicada, imagenPublicId: p.imagenPublicId }));
  }

  async crear(dto: CrearPublicacionDto) {
    this.validarFoto(dto.imagenPublicId);
    const slug = await this.slugLibre(dto.titulo);
    const publicada = dto.publicada ?? false;
    const p = await this.prisma.publicacion.create({
      data: {
        titulo: dto.titulo,
        slug,
        resumen: dto.resumen ?? "",
        contenido: dto.contenido,
        imagenPublicId: dto.imagenPublicId ?? null,
        publicada,
        publicadaEn: publicada ? new Date() : null,
      },
    });
    return { ...this.aPublica(p, true), id: p.id, publicada: p.publicada, imagenPublicId: p.imagenPublicId };
  }

  async actualizar(id: string, dto: ActualizarPublicacionDto) {
    const actual = await this.obtener(id);
    this.validarFoto(dto.imagenPublicId);
    const p = await this.prisma.publicacion.update({
      where: { id },
      data: {
        titulo: dto.titulo,
        resumen: dto.resumen,
        contenido: dto.contenido,
        imagenPublicId: dto.imagenPublicId,
        publicada: dto.publicada,
        // La fecha es la de la primera vez que salió: despublicar y volver a publicar no la mueve al inicio.
        publicadaEn: dto.publicada && !actual.publicadaEn ? new Date() : undefined,
      },
    });
    if (dto.imagenPublicId !== undefined && actual.imagenPublicId && actual.imagenPublicId !== dto.imagenPublicId) {
      void this.cloudinary.eliminar(actual.imagenPublicId);
    }
    return { ...this.aPublica(p, true), id: p.id, publicada: p.publicada, imagenPublicId: p.imagenPublicId };
  }

  async eliminar(id: string) {
    const p = await this.obtener(id);
    await this.prisma.publicacion.delete({ where: { id } });
    if (p.imagenPublicId) void this.cloudinary.eliminar(p.imagenPublicId);
  }

  private async obtener(id: string) {
    const p = await this.prisma.publicacion.findUnique({ where: { id } });
    if (!p) throw new NotFoundException("La publicación no existe.");
    return p;
  }

  private validarFoto(publicId?: string | null) {
    if (publicId && !this.cloudinary.publicIdValido(publicId)) throw new BadRequestException("La foto no es válida.");
  }

  /** "Llegó diciembre" → "llego-diciembre", o "llego-diciembre-2" si ya existe. */
  private async slugLibre(titulo: string) {
    const base = slugDe(titulo).slice(0, 80).replace(/-$/, "") || "publicacion";
    const usados = new Set(
      (await this.prisma.publicacion.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((p) => p.slug),
    );
    let slug = base;
    for (let n = 2; usados.has(slug); n++) slug = `${base}-${n}`;
    return slug;
  }

  private aPublica(p: Publicacion, conContenido: boolean) {
    return {
      slug: p.slug,
      titulo: p.titulo,
      resumen: p.resumen || resumenDe(p.contenido),
      ...(conContenido ? { contenido: p.contenido } : {}),
      imagen: p.imagenPublicId ? this.cloudinary.url(p.imagenPublicId) : null,
      publicadaEn: p.publicadaEn,
      creadaEn: p.creadaEn,
      actualizadaEn: p.actualizadaEn,
    };
  }
}
