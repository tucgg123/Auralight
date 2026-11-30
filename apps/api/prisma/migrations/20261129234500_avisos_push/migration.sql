-- CreateTable
CREATE TABLE "suscripcion_aviso" (
    "id" UUID NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "dispositivo" TEXT NOT NULL DEFAULT 'Dispositivo',
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimo_aviso" TIMESTAMP(3),

    CONSTRAINT "suscripcion_aviso_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "suscripcion_aviso_endpoint_key" ON "suscripcion_aviso"("endpoint");
