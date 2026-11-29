import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength } from "class-validator";

export class PedirSugerenciaDto {
  @ApiProperty({ example: "auralight/a042-frente", description: "public_id de la foto ya subida a Cloudinary" })
  @IsString()
  @MaxLength(200)
  publicId: string;
}
