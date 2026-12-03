import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ENTORNO, type Entorno } from "../../config/entorno";
import { PrismaService } from "../../prisma/prisma.service";
import { CloudinaryService } from "../imagenes/cloudinary.service";
import { construirPrompt, esquemaRespuesta, explicarErrorGemini, limpiarSugerencia, type Sugerencia } from "./sugerencia";

const MATERIALES = [
  "Acero inoxidable",
  "Acero inoxidable dorado",
  "Acero inoxidable negro",
  "Baño de oro",
  "Plata 925",
  "Aleación plateada",
  "Hilo trenzado",
  "Hilo encerado",
];
/** La foto se pide reducida a Cloudinary: Gemini no necesita más y responde más rápido. */
const LADO_FOTO = 768;
const TIEMPO_MAXIMO_MS = 25_000;
const URL_GEMINI = "https://generativelanguage.googleapis.com/v1beta/models";

/** Saca el motivo corto que da Google («INVALID_ARGUMENT: …») para mostrarlo en el panel y poder diagnosticar. */
function detalleGemini(cuerpo: string) {
  try {
    const e = (JSON.parse(cuerpo) as { error?: { status?: string; message?: string } }).error;
    const texto = [e?.status, e?.message].filter(Boolean).join(": ").replace(/\s+/g, " ").slice(0, 160);
    return texto ? `: ${texto}` : "";
  } catch {
    return "";
  }
}

/**
 * Pide a Gemini una sugerencia de nombre, categoría, material, público y descripción
 * a partir de una foto ya subida. Solo rellena el formulario: el administrador revisa antes de guardar.
 */
@Injectable()
export class IaService {
  private readonly logger = new Logger("IA");

  constructor(
    @Inject(ENTORNO) private readonly entorno: Entorno,
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  get activa() {
    return this.entorno.gemini !== null;
  }

  async sugerir(publicId: string): Promise<Sugerencia> {
    const gemini = this.entorno.gemini;
    if (!gemini) throw new ServiceUnavailableException("Las sugerencias con IA no están activas (falta GEMINI_API_KEY).");
    if (!this.cloudinary.publicIdValido(publicId)) throw new BadRequestException("public_id inválido.");
    const url = this.cloudinary.url(publicId, `w_${LADO_FOTO},h_${LADO_FOTO},c_limit,f_jpg,q_80`);
    if (!url) throw new ServiceUnavailableException("Cloudinary no está configurado en la API.");

    const categorias = await this.prisma.categoria.findMany({ select: { slug: true, nombre: true }, orderBy: { orden: "asc" } });
    const foto = await this.descargar(url);

    const peticion = (conEsquema: boolean) => ({
      contents: [
        {
          role: "user",
          parts: [{ inlineData: { mimeType: "image/jpeg", data: foto } }, { text: construirPrompt(categorias, MATERIALES) }],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        ...(conEsquema ? { responseSchema: esquemaRespuesta(categorias) } : {}),
        temperature: 0.6,
      },
    });

    let res = await this.llamar(gemini, peticion(true));
    // Gemini a veces responde 500/503 («modelo saturado»): un segundo intento suele bastar.
    if (res.status >= 500) {
      await new Promise((r) => setTimeout(r, 1500));
      res = await this.llamar(gemini, peticion(true));
    }
    let error = res.ok ? "" : await res.text();
    if (!res.ok && res.status === 400 && !explicarErrorGemini(res.status, error, gemini.modelo)) {
      // Si Google rechaza el esquema, se pide sin él: el prompt ya describe el formato y la respuesta se limpia igual.
      this.logger.warn(`Gemini rechazó la petición con esquema: ${error.slice(0, 300)}`);
      res = await this.llamar(gemini, peticion(false));
      error = res.ok ? "" : await res.text();
    }

    if (res.status === 429) throw new BadGatewayException("Se alcanzó el límite gratis de la IA por ahora. Intenta en un minuto.");
    if (!res.ok) {
      this.logger.warn(`Gemini respondió ${res.status}: ${error.slice(0, 500)}`);
      const explicacion = explicarErrorGemini(res.status, error, gemini.modelo);
      throw explicacion
        ? new ServiceUnavailableException(explicacion)
        : new BadGatewayException(
            `La IA no pudo analizar la foto (Google respondió ${res.status}${detalleGemini(error)}). Llena los datos a mano o intenta otra vez.`,
          );
    }

    const cuerpo = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const texto = cuerpo.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    try {
      return limpiarSugerencia(JSON.parse(texto.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "")), categorias);
    } catch {
      this.logger.warn(`Gemini devolvió algo que no es JSON: ${texto.slice(0, 200)}`);
      throw new BadGatewayException("La IA respondió algo raro. Intenta otra vez.");
    }
  }

  private async llamar(gemini: { apiKey: string; modelo: string }, cuerpo: unknown): Promise<Response> {
    try {
      return await fetch(`${URL_GEMINI}/${gemini.modelo}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": gemini.apiKey },
        signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
        body: JSON.stringify(cuerpo),
      });
    } catch (e) {
      this.logger.warn(`Gemini no respondió: ${(e as Error).message}`);
      throw new BadGatewayException("La IA tardó demasiado. Intenta otra vez.");
    }
  }

  private async descargar(url: string) {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS) }).catch(() => null);
    if (!res?.ok) throw new BadRequestException("No se pudo leer la foto en Cloudinary.");
    return Buffer.from(await res.arrayBuffer()).toString("base64");
  }
}
