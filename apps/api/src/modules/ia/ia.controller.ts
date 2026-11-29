import { Body, Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { AdminGuard } from "../auth/admin.guard";
import { PedirSugerenciaDto } from "./dto/sugerencia.dto";
import { IaService } from "./ia.service";

@ApiTags("admin")
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller("admin/ia")
export class IaController {
  constructor(private readonly ia: IaService) {}

  /** Le dice al panel si mostrar el botón de sugerencias. */
  @Get("estado")
  estado() {
    return { activa: this.ia.activa };
  }

  /** Cuida la cuota gratis de Gemini: máximo 10 sugerencias por minuto. */
  @Post("sugerencia")
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  sugerir(@Body() dto: PedirSugerenciaDto) {
    return this.ia.sugerir(dto.publicId);
  }
}
