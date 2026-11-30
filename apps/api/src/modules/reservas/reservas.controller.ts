import { Body, Controller, Get, Headers, HttpCode, Ip, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiExcludeController, ApiTags } from "@nestjs/swagger";
import { SkipThrottle, Throttle } from "@nestjs/throttler";
import { AdminGuard } from "../auth/admin.guard";
import { CancelarReservaDto, CrearPedidoDto, CrearReservaDto, GestionarReservaDto, LlaveDto } from "./dto/reserva.dto";
import { ReservasService } from "./reservas.service";

@ApiTags("público")
@Controller("reservas")
export class ReservasController {
  constructor(private readonly reservas: ReservasService) {}

  /**
   * «Lo quiero»: aparta la pieza unos minutos. Si otra persona la reservó primero, responde 409.
   * Máximo 10 intentos cada 10 minutos por conexión, para que nadie aparte todo el catálogo a punta de clics.
   */
  @Throttle({ default: { limit: 10, ttl: 10 * 60_000 } })
  @Post()
  crear(@Body() dto: CrearReservaDto, @Ip() ip: string) {
    return this.reservas.reservar(dto.codigo, ip, dto.llave);
  }

  /**
   * Carrito: aparta varias piezas de una vez. Aparta las que sigan libres y devuelve aparte las
   * que ya no lo están (vendidas, ocultas o apartadas por otra persona), para avisarle al cliente.
   */
  @Throttle({ default: { limit: 10, ttl: 10 * 60_000 } })
  @Post("pedido")
  pedido(@Body() dto: CrearPedidoDto, @Ip() ip: string) {
    return this.reservas.reservarPedido(dto.codigos, ip, dto.llave);
  }

  /**
   * Las reservas de este navegador (por su llave). POST para que la llave no quede en la URL
   * ni en los registros del servidor.
   */
  @Throttle({ default: { limit: 60, ttl: 10 * 60_000 } })
  @Post("mias")
  @HttpCode(200)
  mias(@Body() dto: LlaveDto) {
    return this.reservas.mias(dto.llave);
  }

  /** El cliente cancela su propia reserva antes de escribir por WhatsApp. */
  @Throttle({ default: { limit: 20, ttl: 10 * 60_000 } })
  @Post("cancelar")
  @HttpCode(200)
  cancelar(@Body() dto: CancelarReservaDto) {
    return this.reservas.cancelar(dto.id, dto.llave);
  }
}

@ApiTags("admin")
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller("admin/reservas")
export class AdminReservasController {
  constructor(private readonly reservas: ReservasService) {}

  /** Reservas vigentes (activas y confirmadas) y las cerradas de los últimos 7 días. */
  @Get()
  listar() {
    return this.reservas.listar();
  }

  @Patch(":id")
  gestionar(@Param("id", ParseUUIDPipe) id: string, @Body() dto: GestionarReservaDto) {
    return this.reservas.gestionar(id, dto.accion, dto.minutos);
  }
}

/** Lo llama el cron de GitHub Actions cada 15 minutos (ver .github/workflows/liberar-reservas.yml). */
@ApiExcludeController()
@SkipThrottle()
@Controller("internal/reservas")
export class InternoReservasController {
  constructor(private readonly reservas: ReservasService) {}

  @Post("liberar")
  @HttpCode(200)
  liberar(@Headers("authorization") autorizacion?: string) {
    this.reservas.verificarSecretoCron(autorizacion);
    return this.reservas.liberarVencidas();
  }
}
