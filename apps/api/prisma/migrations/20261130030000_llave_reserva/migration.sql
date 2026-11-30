-- Llave del navegador del cliente: le permite ver, reabrir y cancelar su propia reserva.
ALTER TABLE "reserva" ADD COLUMN "llave_hash" TEXT;
CREATE INDEX "reserva_llave_hash_idx" ON "reserva"("llave_hash");
