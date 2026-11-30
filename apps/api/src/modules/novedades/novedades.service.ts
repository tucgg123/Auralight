import { randomBytes } from "node:crypto";
import { BadGatewayException, BadRequestException, Inject, Injectable, Logger, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { verificarSecretoCron } from "../../common/secreto-cron";
import { ENTORNO, type Entorno } from "../../config/entorno";
import { PrismaService } from "../../prisma/prisma.service";
import { CloudinaryService } from "../imagenes/cloudinary.service";
import { condicionEstados } from "../productos/productos.repository";
import { correoConfirmacion, correoPiezasNuevas, tocaEnviar, type PiezaCorreo } from "./correo";
import { ResendService, TAMANO_LOTE, type Correo } from "./resend.service";

/** No se reenvía el correo de confirmación al mismo correo más seguido que esto. */
const REENVIO_CONFIRMACION_MS = 10 * 60_000;
const TOKEN_VALIDO = /^[A-Za-z0-9_-]{20,64}$/;

export const MENSAJE_SUSCRIPCION = "¡Listo! Si es la primera vez, revisa tu correo y confirma para empezar a recibir avisos.";

@Injectable()
export class NovedadesService {
  private readonly logger = new Logger("Novedades");

  constructor(
    private readonly prisma: PrismaService,
    private readonly resend: ResendService,
    private readonly cloudinary: CloudinaryService,
    @Inject(ENTORNO) private readonly entorno: Entorno,
  ) {}

  // ---- Suscripción (público, sin cuenta) ----

  /**
   * Pide aviso de piezas nuevas. Manda un correo para confirmar (así nadie puede suscribir un correo ajeno).
   * Siempre responde lo mismo, para no revelar qué correos ya están en la lista.
   */
  async suscribir(email: string, ahora = new Date()) {
    if (!this.resend.activo) throw new ServiceUnavailableException("Los avisos por correo todavía no están activos.");

    const existente = await this.prisma.suscriptor.findUnique({ where: { email } });
    const respuesta = { ok: true, mensaje: MENSAJE_SUSCRIPCION };
    if (existente?.confirmadoEn && !existente.bajaEn) return respuesta;
    if (existente?.confirmacionEnviadaEn && ahora.getTime() - existente.confirmacionEnviadaEn.getTime() < REENVIO_CONFIRMACION_MS) {
      return respuesta;
    }

    const s = existente
      ? await this.prisma.suscriptor.update({
          where: { id: existente.id },
          data: { bajaEn: null, confirmadoEn: null, confirmacionEnviadaEn: ahora },
        })
      : await this.prisma.suscriptor.create({ data: { email, token: nuevoToken(), confirmacionEnviadaEn: ahora } });

    const c = correoConfirmacion(`${this.entorno.sitioUrl}/avisos/confirmar?token=${s.token}`);
    const enviado = await this.resend.enviarLote([{ para: email, asunto: c.asunto, html: c.html, texto: c.texto }]);
    if (!enviado) {
      await this.prisma.suscriptor.update({ where: { id: s.id }, data: { confirmacionEnviadaEn: null } });
      throw new BadGatewayException("No pudimos enviar el correo de confirmación. Intenta otra vez en un rato.");
    }
    return respuesta;
  }

  async confirmar(token: string, ahora = new Date()) {
    const s = await this.porToken(token);
    if (s.bajaEn) throw new NotFoundException("Este enlace ya no es válido. Vuelve a suscribirte desde la tienda.");
    if (!s.confirmadoEn) await this.prisma.suscriptor.update({ where: { id: s.id }, data: { confirmadoEn: ahora } });
    return { ok: true, email: ocultarEmail(s.email) };
  }

  async darDeBaja(token: string | undefined, ahora = new Date()) {
    const s = await this.porToken(token);
    if (!s.bajaEn) await this.prisma.suscriptor.update({ where: { id: s.id }, data: { bajaEn: ahora } });
    return { ok: true, email: ocultarEmail(s.email) };
  }

  private async porToken(token: string | undefined) {
    if (!token || !TOKEN_VALIDO.test(token)) throw new BadRequestException("El enlace no es válido.");
    const s = await this.prisma.suscriptor.findUnique({ where: { token } });
    if (!s) throw new NotFoundException("Este enlace ya no es válido.");
    return s;
  }

  // ---- Envío de piezas nuevas (cron) ----

  verificarSecretoCron(cabecera: string | undefined) {
    verificarSecretoCron(this.entorno.cronSecret, cabecera);
  }

  /**
   * Junta las piezas disponibles que todavía no se han anunciado y, si ya toca (ver tocaEnviar),
   * manda un solo correo con todas a cada suscriptor confirmado.
   */
  async enviarPiezasNuevas(ahora = new Date()) {
    if (!this.resend.activo) return { enviado: false, motivo: "Falta RESEND_API_KEY en la API." };

    const pendientes = await this.prisma.producto.findMany({
      where: { avisadoEn: null, ...condicionEstados(["DISPONIBLE"], ahora) },
      orderBy: { creadoEn: "desc" },
      include: { imagenes: { orderBy: { orden: "asc" }, take: 1, select: { publicId: true } } },
    });
    if (!pendientes.length) return { enviado: false, motivo: "No hay piezas nuevas." };
    if (!tocaEnviar(pendientes, ahora)) {
      return { enviado: false, motivo: "Esperando: se subieron piezas hace poco y pueden venir más.", piezas: pendientes.length };
    }

    // Se marcan primero: si el cron corre dos veces a la vez, la segunda no encuentra nada y no se repite el correo.
    const ids = pendientes.map((p) => p.id);
    const marcadas = await this.marcar(ids, ahora);
    if (marcadas !== ids.length) {
      await this.desmarcar(ids, ahora);
      return { enviado: false, motivo: "Otro envío está en curso." };
    }

    const suscriptores = await this.prisma.suscriptor.findMany({
      where: { confirmadoEn: { not: null }, bajaEn: null },
      select: { email: true, token: true },
      orderBy: { creadoEn: "asc" },
    });

    const piezas: PiezaCorreo[] = pendientes.map((p) => ({
      codigo: p.codigo,
      nombre: p.nombre,
      precio: p.precio,
      material: p.material,
      foto: p.imagenes[0] ? this.cloudinary.url(p.imagenes[0].publicId, "w_240,h_240,c_fill,f_jpg,q_80") : null,
    }));
    const correos = suscriptores.map((s) => this.correoPara(s, piezas));

    let enviados = 0;
    let fallidos = 0;
    for (let i = 0; i < correos.length; i += TAMANO_LOTE) {
      const lote = correos.slice(i, i + TAMANO_LOTE);
      if (await this.resend.enviarLote(lote)) enviados += lote.length;
      else fallidos += lote.length;
    }

    // Si no salió ninguno (Resend caído o mal configurado), se desmarcan para intentarlo en la próxima vuelta.
    if (correos.length && !enviados) {
      await this.desmarcar(ids, ahora);
      throw new BadGatewayException("No se pudo enviar ningún correo; se intentará en la próxima vuelta.");
    }
    if (fallidos) this.logger.warn(`${fallidos} correos de piezas nuevas no se pudieron enviar.`);
    return { enviado: true, piezas: piezas.length, suscriptores: suscriptores.length, enviados, fallidos };
  }

  // SQL directo para no tocar «actualizado_en»: marcar como avisada no es editar la pieza.
  private marcar(ids: string[], ahora: Date) {
    return this.prisma.$executeRaw`UPDATE "producto" SET "avisado_en" = ${ahora} WHERE "id" = ANY(${ids}::uuid[]) AND "avisado_en" IS NULL`;
  }

  private desmarcar(ids: string[], ahora: Date) {
    return this.prisma.$executeRaw`UPDATE "producto" SET "avisado_en" = NULL WHERE "id" = ANY(${ids}::uuid[]) AND "avisado_en" = ${ahora}`;
  }

  private correoPara(s: { email: string; token: string }, piezas: PiezaCorreo[]): Correo {
    const enlaceBaja = `${this.entorno.sitioUrl}/avisos/baja?token=${s.token}`;
    const c = correoPiezasNuevas(piezas, this.entorno.sitioUrl, enlaceBaja);
    // Baja con un clic desde Gmail, Outlook, etc. (RFC 8058): va directo a la API.
    const api = this.entorno.apiUrlPublica;
    const cabeceras: Record<string, string> = api
      ? { "List-Unsubscribe": `<${api}/novedades/baja?token=${s.token}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
      : { "List-Unsubscribe": `<${enlaceBaja}>` };
    return { para: s.email, asunto: c.asunto, html: c.html, texto: c.texto, cabeceras };
  }

  // ---- Panel ----

  async resumen() {
    const [confirmados, pendientes] = await Promise.all([
      this.prisma.suscriptor.count({ where: { confirmadoEn: { not: null }, bajaEn: null } }),
      this.prisma.producto.count({ where: { avisadoEn: null, ...condicionEstados(["DISPONIBLE"], new Date()) } }),
    ]);
    return { activo: this.resend.activo, suscriptores: confirmados, piezasPorAvisar: pendientes };
  }
}

function nuevoToken() {
  return randomBytes(24).toString("base64url");
}

/** «santi@gmail.com» → «sa•••@gmail.com», para mostrar en la página sin exponer el correo completo. */
export function ocultarEmail(email: string) {
  const [usuario, dominio] = email.split("@");
  return `${usuario.slice(0, 2)}•••@${dominio}`;
}
