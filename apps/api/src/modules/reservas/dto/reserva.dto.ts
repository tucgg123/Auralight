import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsOptional, IsString, Matches, Max, Min } from "class-validator";

export class CrearReservaDto {
  @ApiProperty({ example: "A-042", description: "Código de la pieza" })
  @Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z]{1,3}-\d{1,5}$/, { message: "Código de pieza inválido." })
  codigo: string;
}

/** Cuántas piezas puede llevar un pedido del carrito. Igual al máximo de reservas por persona. */
export const MAX_PIEZAS_POR_PEDIDO = 6;

export class CrearPedidoDto {
  @ApiProperty({ example: ["A-042", "C-017"], description: `Códigos de las piezas del carrito (máximo ${MAX_PIEZAS_POR_PEDIDO})` })
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? value.map((v) => (typeof v === "string" ? v.trim().toUpperCase() : v)) : value,
  )
  @IsArray({ message: "Envía la lista de piezas." })
  @ArrayMinSize(1, { message: "El carrito está vacío." })
  @ArrayMaxSize(MAX_PIEZAS_POR_PEDIDO, { message: `Un pedido puede tener máximo ${MAX_PIEZAS_POR_PEDIDO} piezas.` })
  @IsString({ each: true })
  @Matches(/^[A-Z]{1,3}-\d{1,5}$/, { each: true, message: "Código de pieza inválido." })
  codigos: string[];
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
