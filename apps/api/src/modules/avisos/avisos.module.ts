import { Module } from "@nestjs/common";
import { ENTORNO } from "../../config/entorno";
import { AvisosController } from "./avisos.controller";
import { AvisosService, crearEnviarPush, ENVIAR_PUSH } from "./avisos.service";

/** Avisos push al administrador. Otros módulos importan este para llamar a AvisosService.avisarReserva. */
@Module({
  controllers: [AvisosController],
  providers: [AvisosService, { provide: ENVIAR_PUSH, inject: [ENTORNO], useFactory: crearEnviarPush }],
  exports: [AvisosService],
})
export class AvisosModule {}
