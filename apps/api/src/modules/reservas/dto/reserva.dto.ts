import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, Min } from "class-validator";

export class CrearReservaDto {
  @ApiProperty({ example: "A-042", description: "Código de la pieza" })
  @Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z]{1,3}-\d{1,5}$/, { message: "Código de pieza inválido." })
  codigo: string;
}

export const ACCIONES_RESERVA = ["confirmar", "extender", "liberar"] as const;
export type AccionReserva = (typeof ACCIONES_RESERVA)[number];

export class GestionarReservaDto {
  @ApiProperty({
    enum: ACCIONES_RESERVA,
    description:
      "confirmar: la pieza queda apartada sin vencimiento mientras se coordina la entrega. " +
      "extender: suma minutos a una reserva activa. liberar: la pieza vuelve a estar disponible.",
  })
  @IsIn(ACCIONES_RESERVA, { message: "La acción debe ser confirmar, extender o liberar." })
  accion: AccionReserva;

  @ApiPropertyOptional({ description: "Solo para extender. Por defecto, 60 minutos.", example: 60 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(7 * 24 * 60)
  minutos?: number;
}
