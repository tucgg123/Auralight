-- CreateEnum
CREATE TYPE "TipoPromocion" AS ENUM ('COMBO', 'PROMO');

-- CreateTable
CREATE TABLE "promocion" (
    "id" UUID NOT NULL,
    "tipo" "TipoPromocion" NOT NULL DEFAULT 'COMBO',
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL DEFAULT '',
    "precio" INTEGER,
    "imagen_public_id" TEXT,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "vence_en" DATE,
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizada_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "promocion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promocion_pieza" (
    "promocion_id" UUID NOT NULL,
    "producto_id" UUID NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "promocion_pieza_pkey" PRIMARY KEY ("promocion_id","producto_id")
);

-- CreateTable
CREATE TABLE "publicacion" (
    "id" UUID NOT NULL,
    "titulo" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "resumen" TEXT NOT NULL DEFAULT '',
    "contenido" TEXT NOT NULL,
    "imagen_public_id" TEXT,
    "publicada" BOOLEAN NOT NULL DEFAULT false,
    "publicada_en" TIMESTAMP(3),
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizada_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "publicacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "promocion_activa_vence_en_idx" ON "promocion"("activa", "vence_en");

-- CreateIndex
CREATE INDEX "promocion_pieza_producto_id_idx" ON "promocion_pieza"("producto_id");

-- CreateIndex
CREATE UNIQUE INDEX "publicacion_slug_key" ON "publicacion"("slug");

-- CreateIndex
CREATE INDEX "publicacion_publicada_publicada_en_idx" ON "publicacion"("publicada", "publicada_en");

-- AddForeignKey
ALTER TABLE "promocion_pieza" ADD CONSTRAINT "promocion_pieza_promocion_id_fkey" FOREIGN KEY ("promocion_id") REFERENCES "promocion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promocion_pieza" ADD CONSTRAINT "promocion_pieza_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "producto"("id") ON DELETE CASCADE ON UPDATE CASCADE;
