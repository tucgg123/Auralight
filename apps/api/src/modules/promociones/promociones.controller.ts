import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AdminGuard } from "../auth/admin.guard";
import { ActualizarPromocionDto, CrearPromocionDto } from "./dto/promocion.dto";
import { PromocionesService } from "./promociones.service";

@ApiTags("público")
@Controller("promociones")
export class PromocionesController {
  constructor(private readonly promociones: PromocionesService) {}

  @Get()
  listar() {
    return this.promociones.publicas();
  }
}

@ApiTags("admin")
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller("admin/promociones")
export class AdminPromocionesController {
  constructor(private readonly promociones: PromocionesService) {}

  @Get()
  listar() {
    return this.promociones.todas();
  }

  @Post()
  crear(@Body() dto: CrearPromocionDto) {
    return this.promociones.crear(dto);
  }

  @Patch(":id")
  actualizar(@Param("id", ParseUUIDPipe) id: string, @Body() dto: ActualizarPromocionDto) {
    return this.promociones.actualizar(id, dto);
  }

  @Delete(":id")
  @HttpCode(204)
  eliminar(@Param("id", ParseUUIDPipe) id: string) {
    return this.promociones.eliminar(id);
  }
}
