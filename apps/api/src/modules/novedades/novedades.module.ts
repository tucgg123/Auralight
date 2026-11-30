import { Module } from "@nestjs/common";
import { ImagenesModule } from "../imagenes/imagenes.module";
import { AdminNovedadesController, NovedadesController, InternoNovedadesController } from "./novedades.controller";
import { NovedadesService } from "./novedades.service";
import { ResendService } from "./resend.service";

@Module({
  imports: [ImagenesModule],
  controllers: [NovedadesController, AdminNovedadesController, InternoNovedadesController],
  providers: [NovedadesService, ResendService],
})
export class NovedadesModule {}
