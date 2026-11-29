import { Module } from "@nestjs/common";
import { ImagenesModule } from "../imagenes/imagenes.module";
import { AdminReservasController, InternoReservasController, ReservasController } from "./reservas.controller";
import { ReservasRepository } from "./reservas.repository";
import { ReservasService } from "./reservas.service";

@Module({
  imports: [ImagenesModule],
  controllers: [ReservasController, AdminReservasController, InternoReservasController],
  providers: [ReservasService, ReservasRepository],
})
export class ReservasModule {}
