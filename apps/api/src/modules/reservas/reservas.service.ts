import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import {
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ENTORNO, type Entorno } from "../../config/entorno";
import { AvisosService } from "../avisos/avisos.service";
import { CloudinaryService } from "../imagenes/cloudinary.service";
import { MAX_PIEZAS_POR_PEDIDO, type AccionReserva } from "./dto/reserva.dto";
import { Rechazo, ReservasRepository, type ReservaCompleta } from "./reservas.repository";

/** Cuántas reservas web puede tener corriendo a la vez una misma conexión (alcanza para un carrito lleno). */
export const MAX_RESERVAS_POR_PERSONA = MAX_PIEZAS_POR_PEDIDO;
/** Minutos que suma «extender» si no se dice cuántos. */
export const MINUTOS_EXTENSION = 60;
const MINUTO = 60_000;
/** Las confirmadas no vencen, pero expira_en es obligatoria: se guarda una fecha de referencia. */
const DIAS_RECORDATORIO_CONFIRMADA = 7;

function iguales(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

@Injectable()
export class ReservasService {
  constructor(
    private readonly repo: ReservasRepository,
    private readonly cloudinary: CloudinaryService,
    private readonly avisos: AvisosService,
    @Inject(ENTORNO) private readonly entorno: Entorno,
  ) {}

  /** Guarda un hash de la IP, no la IP: sirve para limitar abusos sin guardar datos personales. */
  hashIp(ip: string) {
    return createHmac("sha256", this.entorno.jwtAccessSecret).update(`reserva:${ip}`).digest("hex").slice(0, 32);
  }

  /**
   * La «llave» identifica al navegador del cliente sin cuenta ni datos personales: la API la crea
   * al apartar, el navegador la guarda y la manda después para ver, reabrir o cancelar su reserva.
   * En la base solo queda su hash, así que quien lea la base no puede usarla.
   */
  nuevaLlave() {
    return randomBytes(32).toString("base64url");
  }

  hashLlave(llave: string) {
    return createHmac("sha256", this.entorno.jwtAccessSecret).update(`llave:${llave}`).digest("hex");
  }

  // ---- Público ----

  async reservar(codigo: string, ip: string, llave?: string, ahora = new Date()) {
    const producto = await this.repo.productoPorCodigo(codigo);
    if (!producto || producto.estado === "OCULTA") throw new NotFoundException("La pieza no existe.");
    if (producto.estado === "VENDIDA") throw new ConflictException("Esta pieza ya se vendió.");
    const minutos = this.entorno.reservaMinutos;

    // ¿Ya es tuya? (volviste a la pieza, recargaste o la página mostraba un estado viejo).
    // Se devuelve la misma reserva, con su hora original, en vez de decir que está ocupada.
    if (llave && producto.estado === "RESERVADA") {
      const mia = await this.repo.activaDeLlave(producto.id, this.hashLlave(llave), ahora);
      if (mia) return { id: mia.id, codigo, expiraEn: mia.expiraEn, minutos, llave, yaEraTuya: true };
    }

    const ipHash = this.hashIp(ip);
    if ((await this.repo.contarActivasDe(ipHash, ahora)) >= MAX_RESERVAS_POR_PERSONA) {
      throw new HttpException(
        `Ya tienes ${MAX_RESERVAS_POR_PERSONA} piezas apartadas. Escríbenos por WhatsApp y te ayudamos.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const expiraEn = new Date(ahora.getTime() + minutos * MINUTO);
    const llaveFinal = llave ?? this.nuevaLlave();
    try {
      const r = await this.repo.reservar(producto.id, ahora, expiraEn, ipHash, this.hashLlave(llaveFinal));
      // Aviso al celular del administrador. Va en segundo plano: no demora ni arriesga la reserva.
      this.avisos.avisarReserva({
        piezas: [{ codigo, nombre: producto.nombre, precio: producto.precio }],
        minutos,
      });
      return { id: r.id, codigo, expiraEn: r.expiraEn, minutos, llave: llaveFinal, yaEraTuya: false };
    } catch (e) {
      if (e instanceof Rechazo) throw new ConflictException("Esta pieza acaba de ser reservada.");
      throw e;
    }
  }

  /**
   * Pedido del carrito. Cada pieza se aparta en su propia transacción (con la misma regla atómica
   * de «Lo quiero»), así una pieza que otra persona apartó primero no tumba el resto del pedido.
   * Las piezas que la misma persona ya tenía apartadas cuentan como apartadas.
   */
  async reservarPedido(codigos: string[], ip: string, llave?: string, ahora = new Date()) {
    const pedidos = [...new Set(codigos)];
    const productos = new Map((await this.repo.productosPorCodigos(pedidos)).map((p) => [p.codigo, p]));
    const ipHash = this.hashIp(ip);
    const llaveFinal = llave ?? this.nuevaLlave();
    const llaveHash = this.hashLlave(llaveFinal);
    const mias = new Map(
      (await this.repo.activasDe(ipHash, llave ? llaveHash : null, ahora)).map((r) => [r.productoId, r]),
    );

    const nuevas = pedidos.filter((c) => {
      const p = productos.get(c);
      return p && !mias.has(p.id) && (p.estado === "DISPONIBLE" || p.estado === "RESERVADA");
    });
    if (mias.size + nuevas.length > MAX_RESERVAS_POR_PERSONA) {
      throw new HttpException(
        `Puedes apartar hasta ${MAX_RESERVAS_POR_PERSONA} piezas a la vez. Quita algunas del carrito o escríbenos por WhatsApp y te ayudamos.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const expiraEn = new Date(ahora.getTime() + this.entorno.reservaMinutos * MINUTO);
    const apartadas: { id: string; codigo: string; nombre: string; precio: number; expiraEn: Date }[] = [];
    const noDisponibles: { codigo: string; motivo: "no-existe" | "vendida" | "reservada" }[] = [];

    for (const codigo of pedidos) {
      const p = productos.get(codigo);
      if (!p || p.estado === "OCULTA") {
        noDisponibles.push({ codigo, motivo: "no-existe" });
        continue;
      }
      if (p.estado === "VENDIDA") {
        noDisponibles.push({ codigo, motivo: "vendida" });
        continue;
      }
      const mia = mias.get(p.id);
      if (mia) {
        apartadas.push({ id: mia.id, codigo, nombre: p.nombre, precio: p.precio, expiraEn: mia.expiraEn });
        continue;
      }
      try {
        const r = await this.repo.reservar(p.id, ahora, expiraEn, ipHash, llaveHash);
        apartadas.push({ id: r.id, codigo, nombre: p.nombre, precio: p.precio, expiraEn: r.expiraEn });
      } catch (e) {
        if (!(e instanceof Rechazo)) throw e;
        noDisponibles.push({ codigo, motivo: "reservada" });
      }
    }

    // Un solo aviso al celular por pedido, no uno por pieza.
    const minutos = this.entorno.reservaMinutos;
    if (apartadas.length) {
      this.avisos.avisarReserva({ piezas: apartadas.map(({ codigo, nombre, precio }) => ({ codigo, nombre, precio })), minutos });
    }
    return { minutos, apartadas, noDisponibles, llave: llaveFinal };
  }

  /** «Tus piezas apartadas»: lo que este navegador tiene apartado ahora (activas y confirmadas). */
  async mias(llave: string, ahora = new Date()) {
    const reservas = await this.repo.vigentesDeLlave(this.hashLlave(llave), ahora);
    return {
      minutos: this.entorno.reservaMinutos,
      reservas: reservas.map((r) => ({
        id: r.id,
        estado: r.estado,
        /** null si está confirmada: ya no vence. */
        expiraEn: r.estado === "CONFIRMADA" ? null : r.expiraEn,
        codigo: r.producto.codigo,
        nombre: r.producto.nombre,
        precio: r.producto.precio,
        categoria: r.producto.categoria,
      })),
    };
  }

  /**
   * El cliente cancela su propia reserva. Solo con la llave del navegador que la hizo, y solo si
   * sigue activa: una confirmada ya se está coordinando por WhatsApp. Cancelar dos veces no falla.
   */
  async cancelar(id: string, llave: string, ahora = new Date()) {
    const reserva = await this.repo.porId(id);
    if (!reserva || !reserva.llaveHash || !iguales(reserva.llaveHash, this.hashLlave(llave))) {
      throw new NotFoundException("No encontramos esa reserva.");
    }
    if (reserva.estado === "CONFIRMADA") {
      throw new ConflictException("Esta reserva ya está confirmada. Escríbenos por WhatsApp si quieres cambiar algo.");
    }
    if (reserva.estado !== "ACTIVA") return { cancelada: false, estado: reserva.estado };
    try {
      await this.repo.liberar(reserva, ["ACTIVA"]);
    } catch (e) {
      if (e instanceof Rechazo) return { cancelada: false, estado: "VENCIDA" as const };
      throw e;
    }
    // Si la reserva ya había vencido, no hace falta avisar: el panel ya no la esperaba.
    if (reserva.expiraEn > ahora) {
      this.avisos.avisarCancelacion({ codigo: reserva.producto.codigo, nombre: reserva.producto.nombre, precio: reserva.producto.precio });
    }
    return { cancelada: true, estado: "CANCELADA" as const };
  }

  // ---- Administración ----

  async listar(ahora = new Date()) {
    const [vigentes, recientes] = await Promise.all([
      this.repo.vigentes(),
      this.repo.recientes(new Date(ahora.getTime() - 7 * 24 * 60 * MINUTO)),
    ]);
    // Vencimiento perezoso: una reserva activa cuyo tiempo pasó ya no cuenta como vigente,
    // aunque el cron todavía no la haya marcado.
    const vencida = (r: ReservaCompleta) => r.estado === "ACTIVA" && r.expiraEn < ahora;
    return {
      vigentes: vigentes.filter((r) => !vencida(r)).map((r) => this.formato(r, ahora)),
      recientes: [...vigentes.filter(vencida), ...recientes].map((r) => this.formato(r, ahora)),
    };
  }

  async gestionar(id: string, accion: AccionReserva, minutos = MINUTOS_EXTENSION, ahora = new Date()) {
    const reserva = await this.repo.porId(id);
    if (!reserva) throw new NotFoundException("La reserva no existe.");
    const vigente = reserva.estado === "CONFIRMADA" || (reserva.estado === "ACTIVA" && reserva.expiraEn >= ahora);

    try {
      if (accion === "liberar") {
        await this.repo.liberar(reserva);
      } else if (accion === "confirmar") {
        // Una reserva vencida se puede confirmar mientras nadie más haya apartado la pieza
        // (el cliente escribió tarde, pero la pieza sigue ahí).
        const recordatorio = new Date(ahora.getTime() + DIAS_RECORDATORIO_CONFIRMADA * 24 * 60 * MINUTO);
        await this.repo.mantener(reserva, "CONFIRMADA", recordatorio, null);
      } else {
        if (reserva.estado === "CONFIRMADA") {
          throw new ConflictException("Esta reserva está confirmada: no vence, no hace falta extenderla.");
        }
        const base = vigente ? reserva.expiraEn : ahora;
        const expiraEn = new Date(base.getTime() + minutos * MINUTO);
        await this.repo.mantener(reserva, "ACTIVA", expiraEn, expiraEn);
      }
    } catch (e) {
      if (e instanceof Rechazo) {
        throw new ConflictException(
          e.motivo === "no-disponible"
            ? "La pieza ya no está apartada (se vendió, se ocultó o alguien más la reservó)."
            : "Esta reserva ya no está activa.",
        );
      }
      throw e;
    }
    const actualizada = await this.repo.porId(id);
    return this.formato(actualizada!, ahora);
  }

  // ---- Cron ----

  verificarSecretoCron(cabecera: string | undefined) {
    const secreto = this.entorno.cronSecret;
    if (!secreto) throw new ServiceUnavailableException("Falta configurar CRON_SECRET en la API.");
    const recibido = Buffer.from((cabecera ?? "").replace(/^Bearer\s+/i, ""));
    const esperado = Buffer.from(secreto);
    if (recibido.length !== esperado.length || !timingSafeEqual(recibido, esperado)) {
      throw new UnauthorizedException("Secreto inválido.");
    }
  }

  liberarVencidas(ahora = new Date()) {
    return this.repo.liberarVencidas(ahora);
  }

  // ---- Formato ----

  private formato(r: ReservaCompleta, ahora: Date) {
    const estado = r.estado === "ACTIVA" && r.expiraEn < ahora ? "VENCIDA" : r.estado;
    const foto = r.producto.imagenes[0]?.publicId;
    return {
      id: r.id,
      estado,
      creadaEn: r.creadaEn,
      /** null si está confirmada: no vence. */
      expiraEn: estado === "CONFIRMADA" ? null : r.expiraEn,
      producto: {
        id: r.producto.id,
        codigo: r.producto.codigo,
        nombre: r.producto.nombre,
        precio: r.producto.precio,
        estado: r.producto.estado,
        foto: foto ? this.cloudinary.url(foto) : null,
      },
    };
  }
}
