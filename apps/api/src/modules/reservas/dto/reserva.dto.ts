import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, Min } from "class-validator";

/** Formato de la llave que la API le entrega al navegador del cliente (32 bytes en base64url). */
export const FORMATO_LLAVE = /^[A-Za-z0-9_-]{43}$/;

const descripcionLlave =
  "Llave que la API entregó a este navegador en una reserva anterior. Con ella, volver a apartar " +
  "una pieza que ya es tuya devuelve tu misma reserva en vez de decir que está ocupada.";

export class CrearReservaDto {
  @ApiProperty({ example: "A-042", description: "Código de la pieza" })
  @Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z]{1,3}-\d{1,5}$/, { message: "Código de pieza inválido." })
  codigo: string;

  @ApiPropertyOptional({ description: descripcionLlave })
  @IsOptional()
  @IsString()
  @Matches(FORMATO_LLAVE, { message: "Llave inválida." })
  llave?: string;
}

/** Consultar las reservas propias: solo con la llave del navegador. */
export class LlaveDto {
  @ApiProperty({ description: "Llave que la API entregó a este navegador al apartar." })
  @IsString()
  @Matches(FORMATO_LLAVE, { message: "Llave inválida." })
  llave: string;
}

/** El cliente cancela su propia reserva (por ejemplo, se arrepintió antes de escribir). */
export class CancelarReservaDto extends LlaveDto {
  @ApiProperty({ description: "Id de la reserva" })
  @IsUUID("all", { message: "Reserva inválida." })
  id: string;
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

  @ApiPropertyOptional({ description: descripcionLlave })
  @IsOptional()
  @IsString()
  @Matches(FORMATO_LLAVE, { message: "Llave inválida." })
  llave?: string;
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
