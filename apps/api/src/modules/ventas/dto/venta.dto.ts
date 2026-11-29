import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsDateString, IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from "class-validator";
import { CanalVenta } from "@prisma/client";

export class RegistrarVentaDto {
  @ApiProperty({ enum: CanalVenta })
  @IsEnum(CanalVenta, { message: "Canal de venta inválido." })
  canal: CanalVenta;

  @ApiPropertyOptional({ description: "Feria donde se vendió, si aplica" })
  @IsOptional()
  @IsUUID()
  feriaId?: string;

  @ApiPropertyOptional({ description: "Precio cobrado. Si no se envía, se usa el precio publicado." })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(50_000_000)
  precioFinal?: number;
}

export class FiltroVentasDto {
  @ApiPropertyOptional({ enum: CanalVenta })
  @IsOptional()
  @IsEnum(CanalVenta, { message: "Canal de venta inválido." })
  canal?: CanalVenta;

  @ApiPropertyOptional({ description: "Solo las ventas de esta feria" })
  @IsOptional()
  @IsUUID()
  feriaId?: string;

  @ApiPropertyOptional({ example: "2026-11-01", description: "Desde este día (hora de Colombia), incluido" })
  @IsOptional()
  @IsDateString({ strict: true })
  desde?: string;

  @ApiPropertyOptional({ example: "2026-11-30", description: "Hasta este día (hora de Colombia), incluido" })
  @IsOptional()
  @IsDateString({ strict: true })
  hasta?: string;

  @ApiPropertyOptional({ default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limite?: number;
}
