import { Module } from "@nestjs/common";
import { ImagenesModule } from "../imagenes/imagenes.module";
import { IaController } from "./ia.controller";
import { IaService } from "./ia.service";

@Module({ imports: [ImagenesModule], controllers: [IaController], providers: [IaService] })
export class IaModule {}
