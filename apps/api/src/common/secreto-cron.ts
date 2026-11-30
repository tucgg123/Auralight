import { timingSafeEqual } from "node:crypto";
import { ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";

/** Valida el «Authorization: Bearer <CRON_SECRET>» que mandan los crons de GitHub Actions. */
export function verificarSecretoCron(secreto: string | null, cabecera: string | undefined) {
  if (!secreto) throw new ServiceUnavailableException("Falta configurar CRON_SECRET en la API.");
  const recibido = Buffer.from((cabecera ?? "").replace(/^Bearer\s+/i, ""));
  const esperado = Buffer.from(secreto);
  if (recibido.length !== esperado.length || !timingSafeEqual(recibido, esperado)) {
    throw new UnauthorizedException("Secreto inválido.");
  }
}
