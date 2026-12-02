import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

const recortar = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export const TIPOS_PROMOCION = ["COMBO", "PROMO"] as const;
export type TipoPromocion = (typeof TIPOS_PROMOCION)[number];

export class CrearPromocionDto {
  @ApiProperty({ enum: TIPOS_PROMOCION, example: "COMBO", description: "COMBO: varias piezas juntas. PROMO: una oferta libre." })
  @IsIn(TIPOS_PROMOCION, { message: "El tipo debe ser COMBO o PROMO." })
  tipo: TipoPromocion;

  @ApiProperty({ example: "Combo Noche de Gala" })
  @Transform(recortar)
  @IsString()
  @MinLength(3)
  @MaxLength(80)
  titulo: string;

  @ApiPropertyOptional({ example: "Collar y aretes que combinan, juntos con descuento." })
  @IsOptional()
  @Transform(recortar)
  @IsString()
  @MaxLength(600)
  descripcion?: string;

  @ApiPropertyOptional({ example: 70000, description: "Precio del combo o la promo. null = sin precio fijo." })
  @IsOptional()
  @IsInt({ message: "El precio debe ser un número entero." })
  @Min(1000)
  @Max(50_000_000)
  precio?: number | null;

  @ApiPropertyOptional({ example: "auralight/combo-gala", description: "Foto propia (public_id de Cloudinary). null la quita." })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  imagenPublicId?: string | null;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  activa?: boolean;

  @ApiPropertyOptional({ example: "2026-12-24", description: "Último día en que se muestra. null = no vence." })
  @IsOptional()
  @IsDateString({ strict: true }, { message: "La fecha debe tener formato AAAA-MM-DD." })
  venceEn?: string | null;

  @ApiPropertyOptional({ type: [String], description: "Ids de las piezas del combo, en orden." })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10, { message: "Un combo puede tener máximo 10 piezas." })
  @IsUUID("all", { each: true })
  piezas?: string[];
}

export class ActualizarPromocionDto extends PartialType(CrearPromocionDto) {}
