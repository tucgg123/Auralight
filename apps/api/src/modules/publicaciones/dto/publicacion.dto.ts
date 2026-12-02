import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

const recortar = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export class CrearPublicacionDto {
  @ApiProperty({ example: "Llegó la colección de diciembre" })
  @Transform(recortar)
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  titulo: string;

  @ApiPropertyOptional({ example: "Piezas doradas para las fiestas, cada una única." })
  @IsOptional()
  @Transform(recortar)
  @IsString()
  @MaxLength(280)
  resumen?: string;

  @ApiProperty({ description: "Texto de la publicación. Una línea en blanco separa los párrafos." })
  @Transform(recortar)
  @IsString()
  @MinLength(10, { message: "Escribe al menos una frase." })
  @MaxLength(20_000)
  contenido: string;

  @ApiPropertyOptional({ example: "auralight/diciembre-portada", description: "Foto de portada (public_id). null la quita." })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  imagenPublicId?: string | null;

  @ApiPropertyOptional({ description: "true la muestra en la tienda; false la deja como borrador." })
  @IsOptional()
  @IsBoolean()
  publicada?: boolean;
}

export class ActualizarPublicacionDto extends PartialType(CrearPublicacionDto) {}
