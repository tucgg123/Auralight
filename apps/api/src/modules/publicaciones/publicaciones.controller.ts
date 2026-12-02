import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AdminGuard } from "../auth/admin.guard";
import { ActualizarPublicacionDto, CrearPublicacionDto } from "./dto/publicacion.dto";
import { PublicacionesService } from "./publicaciones.service";

@ApiTags("público")
@Controller("publicaciones")
export class PublicacionesController {
  constructor(private readonly publicaciones: PublicacionesService) {}

  @Get()
  listar() {
    return this.publicaciones.publicas();
  }

  @Get(":slug")
  detalle(@Param("slug") slug: string) {
    return this.publicaciones.porSlug(slug);
  }
}

@ApiTags("admin")
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller("admin/publicaciones")
export class AdminPublicacionesController {
  constructor(private readonly publicaciones: PublicacionesService) {}

  @Get()
  listar() {
    return this.publicaciones.todas();
  }

  @Post()
  crear(@Body() dto: CrearPublicacionDto) {
    return this.publicaciones.crear(dto);
  }

  @Patch(":id")
  actualizar(@Param("id", ParseUUIDPipe) id: string, @Body() dto: ActualizarPublicacionDto) {
    return this.publicaciones.actualizar(id, dto);
  }

  @Delete(":id")
  @HttpCode(204)
  eliminar(@Param("id", ParseUUIDPipe) id: string) {
    return this.publicaciones.eliminar(id);
  }
}
