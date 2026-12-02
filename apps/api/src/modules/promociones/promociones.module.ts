import { Module } from "@nestjs/common";
import { ImagenesModule } from "../imagenes/imagenes.module";
import { AdminPromocionesController, PromocionesController } from "./promociones.controller";
import { PromocionesService } from "./promociones.service";

@Module({
  imports: [ImagenesModule],
  controllers: [PromocionesController, AdminPromocionesController],
  providers: [PromocionesService],
})
export class PromocionesModule {}
