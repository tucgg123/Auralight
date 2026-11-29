import { BadRequestException, Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiQuery, ApiTags } from "@nestjs/swagger";
import { AdminGuard } from "../auth/admin.guard";
import { PERIODOS, type Periodo } from "./calculo";
import { EstadisticasService } from "./estadisticas.service";

@ApiTags("admin")
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller("admin/estadisticas")
export class EstadisticasController {
  constructor(private readonly estadisticas: EstadisticasService) {}

  @Get()
  @ApiQuery({ name: "periodo", enum: PERIODOS, required: false })
  obtener(@Query("periodo") periodo: string = "mes") {
    if (!PERIODOS.includes(periodo as Periodo)) {
      throw new BadRequestException(`periodo debe ser uno de: ${PERIODOS.join(", ")}.`);
    }
    return this.estadisticas.obtener(periodo as Periodo);
  }
}
