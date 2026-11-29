import { Module } from "@nestjs/common";
import { ImagenesModule } from "../imagenes/imagenes.module";
import { AdminAvisosController, AvisosController, InternoAvisosController } from "./avisos.controller";
import { AvisosService } from "./avisos.service";
import { ResendService } from "./resend.service";

@Module({
  imports: [ImagenesModule],
  controllers: [AvisosController, AdminAvisosController, InternoAvisosController],
  providers: [AvisosService, ResendService],
})
export class AvisosModule {}
