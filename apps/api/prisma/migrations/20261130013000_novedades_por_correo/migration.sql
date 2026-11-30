-- AlterTable
ALTER TABLE "producto" ADD COLUMN     "avisado_en" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "suscriptor" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "confirmado_en" TIMESTAMP(3),
    "confirmacion_enviada_en" TIMESTAMP(3),
    "baja_en" TIMESTAMP(3),
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "suscriptor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "suscriptor_email_key" ON "suscriptor"("email");

-- CreateIndex
CREATE UNIQUE INDEX "suscriptor_token_key" ON "suscriptor"("token");

-- CreateIndex
CREATE INDEX "suscriptor_confirmado_en_baja_en_idx" ON "suscriptor"("confirmado_en", "baja_en");

-- Las piezas que ya existían no se anuncian: solo las que se suban de aquí en adelante.
UPDATE "producto" SET "avisado_en" = CURRENT_TIMESTAMP;
