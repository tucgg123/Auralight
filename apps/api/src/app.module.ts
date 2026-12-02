import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { EntornoModule } from "./config/config.module";
import { ENTORNO, type Entorno } from "./config/entorno";
import { AuthModule } from "./modules/auth/auth.module";
import { NovedadesModule } from "./modules/novedades/novedades.module";
import { AvisosModule } from "./modules/avisos/avisos.module";
import { CategoriasModule } from "./modules/categorias/categorias.module";
import { EstadisticasModule } from "./modules/estadisticas/estadisticas.module";
import { FeriasModule } from "./modules/ferias/ferias.module";
import { IaModule } from "./modules/ia/ia.module";
import { ImagenesModule } from "./modules/imagenes/imagenes.module";
import { PromocionesModule } from "./modules/promociones/promociones.module";
import { PublicacionesModule } from "./modules/publicaciones/publicaciones.module";
import { ProductosModule } from "./modules/productos/productos.module";
import { ReservasModule } from "./modules/reservas/reservas.module";
import { SaludController } from "./modules/salud/salud.controller";
import { VentasModule } from "./modules/ventas/ventas.module";
import { PrismaModule } from "./prisma/prisma.module";

@Module({
  imports: [
    EntornoModule,
    PrismaModule,
    // Límite general por IP y por minuto (120 por defecto; ver LIMITE_PETICIONES_POR_MINUTO).
    ThrottlerModule.forRootAsync({
      inject: [ENTORNO],
      useFactory: (entorno: Entorno) => [{ ttl: 60_000, limit: entorno.limitePorMinuto }],
    }),
    AuthModule,
    CategoriasModule,
    ProductosModule,
    ImagenesModule,
    VentasModule,
    FeriasModule,
    IaModule,
    EstadisticasModule,
    ReservasModule,
    NovedadesModule,
    AvisosModule,
    PromocionesModule,
    PublicacionesModule,
  ],
  controllers: [SaludController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
