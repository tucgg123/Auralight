import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsString, IsUrl, MaxLength, ValidateNested } from "class-validator";

class ClavesSuscripcionDto {
  @IsString()
  @MaxLength(200)
  p256dh: string;

  @IsString()
  @MaxLength(100)
  auth: string;
}

/** Lo que entrega el navegador con PushManager.subscribe(). */
export class SuscripcionDto {
  @ApiProperty({ example: "https://fcm.googleapis.com/fcm/send/…" })
  @IsUrl({ protocols: ["https"], require_protocol: true, require_tld: true }, { message: "Dirección de avisos inválida." })
  @MaxLength(1000)
  endpoint: string;

  @ValidateNested()
  @Type(() => ClavesSuscripcionDto)
  keys: ClavesSuscripcionDto;
}

export class QuitarSuscripcionDto {
  @IsUrl({ protocols: ["https"], require_protocol: true }, { message: "Dirección de avisos inválida." })
  @MaxLength(1000)
  endpoint: string;
}
