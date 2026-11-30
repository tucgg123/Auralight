import { ApiProperty } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsEmail, IsString, Matches, MaxLength } from "class-validator";

export class SuscribirDto {
  @ApiProperty({ example: "cliente@correo.com" })
  @Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: "Escribe un correo válido." })
  @MaxLength(254, { message: "Escribe un correo válido." })
  email: string;
}

export class TokenDto {
  @ApiProperty({ description: "El código que llega en el enlace del correo." })
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{20,64}$/, { message: "El enlace no es válido." })
  token: string;
}
