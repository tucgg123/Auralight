import { Inject, Injectable, Logger } from "@nestjs/common";
import { ENTORNO, type Entorno } from "../../config/entorno";

export interface Correo {
  para: string;
  asunto: string;
  html: string;
  texto: string;
  cabeceras?: Record<string, string>;
}

const URL_RESEND = "https://api.resend.com";
/** Resend acepta hasta 100 correos por llamada en /emails/batch. */
export const TAMANO_LOTE = 100;
const TIEMPO_MAXIMO_MS = 20_000;

/** Envía correos con la API de Resend (https://resend.com/docs/api-reference). */
@Injectable()
export class ResendService {
  private readonly logger = new Logger("Correo");

  constructor(@Inject(ENTORNO) private readonly entorno: Entorno) {}

  get activo() {
    return this.entorno.resend !== null;
  }

  /** Envía un lote (máximo 100). Devuelve true si Resend lo aceptó. */
  async enviarLote(correos: Correo[]): Promise<boolean> {
    const resend = this.entorno.resend;
    if (!resend || !correos.length) return false;
    const cuerpo = correos.map((c) => ({
      from: resend.remitente,
      to: [c.para],
      subject: c.asunto,
      html: c.html,
      text: c.texto,
      ...(c.cabeceras ? { headers: c.cabeceras } : {}),
    }));
    try {
      const res = await fetch(`${URL_RESEND}/emails${correos.length === 1 ? "" : "/batch"}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${resend.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(correos.length === 1 ? cuerpo[0] : cuerpo),
        signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
      });
      if (!res.ok) {
        this.logger.warn(`Resend respondió ${res.status}: ${(await res.text()).slice(0, 300)}`);
        return false;
      }
      return true;
    } catch (e) {
      this.logger.warn(`Resend no respondió: ${(e as Error).message}`);
      return false;
    }
  }
}
