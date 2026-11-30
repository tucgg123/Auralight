import { Inject, Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import webpush from "web-push";
import { ENTORNO, type Entorno } from "../../config/entorno";
import { PrismaService } from "../../prisma/prisma.service";
import { mensajeCancelacion, mensajeReserva, nombreDispositivo, type ContenidoAviso, type PiezaAvisada } from "./mensaje";

export interface DestinoPush {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** Quién entrega el aviso. En producción es web-push; las pruebas lo reemplazan para no salir a internet. */
export type EnviarPush = (destino: DestinoPush, contenido: string) => Promise<unknown>;
export const ENVIAR_PUSH = Symbol("ENVIAR_PUSH");

/** Códigos con los que el servicio de push dice que esa suscripción ya no existe. */
const SUSCRIPCION_MUERTA = new Set([404, 410]);

/**
 * Avisos al celular del administrador (web push, sin apps de terceros).
 * Si faltan las claves VAPID, todo sigue funcionando y simplemente no se envían avisos.
 */
@Injectable()
export class AvisosService {
  private readonly log = new Logger("Avisos");

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENTORNO) private readonly entorno: Entorno,
    @Inject(ENVIAR_PUSH) private readonly enviar: EnviarPush,
  ) {}

  get activos() {
    return this.entorno.avisos !== null;
  }

  async estado() {
    const dispositivos = await this.prisma.suscripcionAviso.findMany({
      orderBy: { creadaEn: "asc" },
      select: { id: true, dispositivo: true, creadaEn: true, ultimoAviso: true },
    });
    return { activos: this.activos, clavePublica: this.entorno.avisos?.clavePublica ?? null, dispositivos };
  }

  guardar(s: DestinoPush, userAgent?: string) {
    this.exigirActivos();
    const datos = { p256dh: s.keys.p256dh, auth: s.keys.auth, dispositivo: nombreDispositivo(userAgent) };
    return this.prisma.suscripcionAviso.upsert({
      where: { endpoint: s.endpoint },
      create: { endpoint: s.endpoint, ...datos },
      update: datos,
      select: { id: true, dispositivo: true, creadaEn: true, ultimoAviso: true },
    });
  }

  async quitar(endpoint: string) {
    await this.prisma.suscripcionAviso.deleteMany({ where: { endpoint } });
  }

  async quitarPorId(id: string) {
    await this.prisma.suscripcionAviso.deleteMany({ where: { id } });
  }

  async probar() {
    this.exigirActivos();
    return this.enviarATodos({
      titulo: "Avisos activados",
      cuerpo: "Así te llegará cada reserva nueva de la tienda.",
      url: "/admin/reservas",
      etiqueta: "prueba",
    });
  }

  /**
   * Avisa que entró una reserva: una pieza («Lo quiero») o varias (pedido del carrito).
   * Siempre manda un solo aviso por reserva. Corre en segundo plano y nunca lanza errores:
   * si el aviso falla, la reserva del cliente no se ve afectada.
   */
  avisarReserva(datos: { piezas: PiezaAvisada[]; minutos?: number }): void {
    if (!this.activos || datos.piezas.length === 0) return;
    void this.enviarATodos(mensajeReserva(datos.piezas, datos.minutos)).catch((e: unknown) =>
      this.log.warn(`No se pudo avisar la reserva: ${e instanceof Error ? e.message : String(e)}`),
    );
  }

  /** Avisa que el cliente canceló su reserva desde la tienda: la pieza ya volvió al catálogo. */
  avisarCancelacion(pieza: PiezaAvisada): void {
    if (!this.activos) return;
    void this.enviarATodos(mensajeCancelacion(pieza)).catch((e: unknown) =>
      this.log.warn(`No se pudo avisar la cancelación: ${e instanceof Error ? e.message : String(e)}`),
    );
  }

  /** Envía a todos los dispositivos registrados y borra los que ya no existen. */
  async enviarATodos(contenido: ContenidoAviso) {
    const destinos = await this.prisma.suscripcionAviso.findMany();
    const cuerpo = JSON.stringify(contenido);
    let enviados = 0;
    const muertas: string[] = [];
    const entregados: string[] = [];

    await Promise.all(
      destinos.map(async (d) => {
        try {
          await this.enviar({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, cuerpo);
          enviados++;
          entregados.push(d.id);
        } catch (e) {
          const codigo = (e as { statusCode?: number }).statusCode;
          if (codigo && SUSCRIPCION_MUERTA.has(codigo)) muertas.push(d.id);
          else this.log.warn(`Aviso no entregado a ${d.dispositivo} (${codigo ?? "sin respuesta"}).`);
        }
      }),
    );

    if (muertas.length) await this.prisma.suscripcionAviso.deleteMany({ where: { id: { in: muertas } } });
    if (entregados.length) {
      await this.prisma.suscripcionAviso.updateMany({ where: { id: { in: entregados } }, data: { ultimoAviso: new Date() } });
    }
    return { enviados, dispositivos: destinos.length - muertas.length };
  }

  private exigirActivos() {
    if (!this.activos) {
      throw new ServiceUnavailableException("Los avisos no están activos: faltan VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY en la API.");
    }
  }
}

/** Envío real con web-push, firmado con las claves VAPID de la API. */
export function crearEnviarPush(entorno: Entorno): EnviarPush {
  const claves = entorno.avisos;
  if (!claves) return async () => undefined;
  const opciones = {
    vapidDetails: { subject: claves.contacto, publicKey: claves.clavePublica, privateKey: claves.clavePrivada },
    TTL: 6 * 60 * 60, // si el celular está apagado, el aviso espera hasta 6 horas
    urgency: "high" as const,
  };
  return (destino, contenido) => webpush.sendNotification(destino, contenido, opciones);
}
