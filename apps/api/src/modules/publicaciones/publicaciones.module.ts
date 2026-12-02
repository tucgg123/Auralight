import { Module } from "@nestjs/common";
import { ImagenesModule } from "../imagenes/imagenes.module";
import { AdminPublicacionesController, PublicacionesController } from "./publicaciones.controller";
import { PublicacionesService } from "./publicaciones.service";

@Module({
  imports: [ImagenesModule],
  controllers: [PublicacionesController, AdminPublicacionesController],
  providers: [PublicacionesService],
})
export class PublicacionesModule {}
