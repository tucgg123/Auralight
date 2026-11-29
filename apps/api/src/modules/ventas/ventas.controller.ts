import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AdminGuard, AdminId } from "../auth/admin.guard";
import { FiltroVentasDto, RegistrarVentaDto } from "./dto/venta.dto";
import { VentasService } from "./ventas.service";

@ApiTags("admin")
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller("admin")
export class VentasController {
  constructor(private readonly ventas: VentasService) {}

  @Post("productos/:id/venta")
  registrar(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: RegistrarVentaDto,
    @AdminId() adminId: string,
  ) {
    return this.ventas.registrar(id, dto, adminId);
  }

  @Delete("productos/:id/venta")
  @HttpCode(204)
  deshacer(@Param("id", ParseUUIDPipe) id: string) {
    return this.ventas.deshacer(id);
  }

  /** Ventas más recientes primero, con filtros por canal, feria y fechas. */
  @Get("ventas")
  listar(@Query() filtro: FiltroVentasDto) {
    return this.ventas.listar(filtro);
  }

  /** Totales (cantidad e ingresos) por canal para el mismo filtro, sin el límite de la lista. */
  @Get("ventas/resumen")
  resumen(@Query() filtro: FiltroVentasDto) {
    return this.ventas.resumen(filtro);
  }
}
