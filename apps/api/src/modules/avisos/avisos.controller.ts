import { Body, Controller, Delete, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { AdminGuard } from "../auth/admin.guard";
import { AvisosService } from "./avisos.service";
import { QuitarSuscripcionDto, SuscripcionDto } from "./dto/suscripcion.dto";

@ApiTags("admin")
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller("admin/avisos")
export class AvisosController {
  constructor(private readonly avisos: AvisosService) {}

  /** Si los avisos están activos, la clave pública para suscribirse y los dispositivos registrados. */
  @Get()
  estado() {
    return this.avisos.estado();
  }

  /** Registra este celular o computador. Si ya estaba, actualiza sus claves. */
  @Post("suscripciones")
  suscribir(@Body() dto: SuscripcionDto, @Headers("user-agent") userAgent?: string) {
    return this.avisos.guardar(dto, userAgent);
  }

  /** Deja de enviar avisos a este dispositivo (se usa al desactivar desde el mismo dispositivo). */
  @Post("suscripciones/quitar")
  @HttpCode(204)
  quitar(@Body() dto: QuitarSuscripcionDto) {
    return this.avisos.quitar(dto.endpoint);
  }

  /** Quita un dispositivo de la lista (por ejemplo, un celular perdido). */
  @Delete("suscripciones/:id")
  @HttpCode(204)
  quitarPorId(@Param("id", ParseUUIDPipe) id: string) {
    return this.avisos.quitarPorId(id);
  }

  @Post("prueba")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  probar() {
    return this.avisos.probar();
  }
}
