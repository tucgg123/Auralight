import { Body, Controller, Get, Headers, HttpCode, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiExcludeController, ApiTags } from "@nestjs/swagger";
import { SkipThrottle, Throttle } from "@nestjs/throttler";
import { AdminGuard } from "../auth/admin.guard";
import { AvisosService } from "./avisos.service";
import { SuscribirDto, TokenDto } from "./dto/avisos.dto";

@ApiTags("público")
@Controller("avisos")
export class AvisosController {
  constructor(private readonly avisos: AvisosService) {}

  /** «Avísame de piezas nuevas»: manda un correo para confirmar. Máximo 5 intentos cada 10 minutos por conexión. */
  @Throttle({ default: { limit: 5, ttl: 10 * 60_000 } })
  @Post("suscribir")
  @HttpCode(200)
  suscribir(@Body() dto: SuscribirDto) {
    return this.avisos.suscribir(dto.email);
  }

  @Post("confirmar")
  @HttpCode(200)
  confirmar(@Body() dto: TokenDto) {
    return this.avisos.confirmar(dto.token);
  }

  /**
   * Darse de baja. El token puede venir en el cuerpo (página de la web) o en la URL
   * (botón «Cancelar suscripción» de Gmail y otros, que hacen POST con List-Unsubscribe=One-Click).
   */
  @Post("baja")
  @HttpCode(200)
  baja(@Query("token") tokenUrl?: string, @Body() cuerpo?: Record<string, unknown>) {
    const token = typeof cuerpo?.token === "string" ? cuerpo.token : tokenUrl;
    return this.avisos.darDeBaja(token);
  }
}

@ApiTags("admin")
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller("admin/avisos")
export class AdminAvisosController {
  constructor(private readonly avisos: AvisosService) {}

  /** Cuántas personas reciben avisos y cuántas piezas esperan el próximo correo. */
  @Get()
  resumen() {
    return this.avisos.resumen();
  }
}

/** Lo llama el cron de GitHub Actions cada hora (ver .github/workflows/avisos-piezas-nuevas.yml). */
@ApiExcludeController()
@SkipThrottle()
@Controller("internal/avisos")
export class InternoAvisosController {
  constructor(private readonly avisos: AvisosService) {}

  @Post("enviar")
  @HttpCode(200)
  enviar(@Headers("authorization") autorizacion?: string) {
    this.avisos.verificarSecretoCron(autorizacion);
    return this.avisos.enviarPiezasNuevas();
  }
}
