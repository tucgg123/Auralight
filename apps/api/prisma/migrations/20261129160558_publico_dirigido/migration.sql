-- CreateEnum
CREATE TYPE "Publico" AS ENUM ('HOMBRE', 'MUJER', 'UNISEX');

-- AlterTable
ALTER TABLE "producto" ADD COLUMN     "publico" "Publico" NOT NULL DEFAULT 'UNISEX';
