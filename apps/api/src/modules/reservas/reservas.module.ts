import { Module } from "@nestjs/common";
import { AvisosModule } from "../avisos/avisos.module";
import { ImagenesModule } from "../imagenes/imagenes.module";
import { AdminReservasController, InternoReservasController, ReservasController } from "./reservas.controller";
import { ReservasRepository } from "./reservas.repository";
import { ReservasService } from "./reservas.service";

@Module({
  imports: [ImagenesModule, AvisosModule],
  controllers: [ReservasController, AdminReservasController, InternoReservasController],
  providers: [ReservasService, ReservasRepository],
})
export class ReservasModule {}
