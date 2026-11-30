import { Body, Controller, Get, Headers, HttpCode, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiExcludeController, ApiTags } from "@nestjs/swagger";
import { SkipThrottle, Throttle } from "@nestjs/throttler";
import { AdminGuard } from "../auth/admin.guard";
import { NovedadesService } from "./novedades.service";
import { SuscribirDto, TokenDto } from "./dto/novedades.dto";

@ApiTags("público")
@Controller("novedades")
export class NovedadesController {
  constructor(private readonly novedades: NovedadesService) {}

  /** «Avísame de piezas nuevas»: manda un correo para confirmar. Máximo 5 intentos cada 10 minutos por conexión. */
  @Throttle({ default: { limit: 5, ttl: 10 * 60_000 } })
  @Post("suscribir")
  @HttpCode(200)
  suscribir(@Body() dto: SuscribirDto) {
    return this.novedades.suscribir(dto.email);
  }

  @Post("confirmar")
  @HttpCode(200)
  confirmar(@Body() dto: TokenDto) {
    return this.novedades.confirmar(dto.token);
  }

  /**
   * Darse de baja. El token puede venir en el cuerpo (página de la web) o en la URL
   * (botón «Cancelar suscripción» de Gmail y otros, que hacen POST con List-Unsubscribe=One-Click).
   */
  @Post("baja")
  @HttpCode(200)
  baja(@Query("token") tokenUrl?: string, @Body() cuerpo?: Record<string, unknown>) {
    const token = typeof cuerpo?.token === "string" ? cuerpo.token : tokenUrl;
    return this.novedades.darDeBaja(token);
  }
}

@ApiTags("admin")
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller("admin/novedades")
export class AdminNovedadesController {
  constructor(private readonly novedades: NovedadesService) {}

  /** Cuántas personas reciben avisos y cuántas piezas esperan el próximo correo. */
  @Get()
  resumen() {
    return this.novedades.resumen();
  }
}

/** Lo llama el cron de GitHub Actions cada hora (ver .github/workflows/novedades-por-correo.yml). */
@ApiExcludeController()
@SkipThrottle()
@Controller("internal/novedades")
export class InternoNovedadesController {
  constructor(private readonly novedades: NovedadesService) {}

  @Post("enviar")
  @HttpCode(200)
  enviar(@Headers("authorization") autorizacion?: string) {
    this.novedades.verificarSecretoCron(autorizacion);
    return this.novedades.enviarPiezasNuevas();
  }
}
