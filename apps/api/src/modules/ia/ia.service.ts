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
const TIEMPO_MAXIMO_MS = 20_000;
/** Modelos de respaldo (alias que Google mantiene apuntando a versiones vigentes) si el principal falla. */
const MODELOS_RESPALDO = ["gemini-flash-lite-latest", "gemini-2.5-flash"];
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

    // Si el modelo elegido está saturado (503), sin cupo (429) o ya no existe (404), se prueba con otro.
    const modelos = [...new Set([gemini.modelo, ...MODELOS_RESPALDO])];
    let conEsquema = true;
    let ultimo: { status: number; error: string } = { status: 0, error: "" };
    let res: Response | null = null;

    for (const modelo of modelos) {
      for (let intento = 0; intento < 2; intento++) {
        const r = await this.llamar(gemini.apiKey, modelo, peticion(conEsquema));
        if (!r) break; // tardó demasiado: siguiente modelo
        if (r.ok) {
          res = r;
          break;
        }
        const error = await r.text();
        ultimo = { status: r.status, error };
        this.logger.warn(`Gemini (${modelo}) respondió ${r.status}: ${error.slice(0, 300)}`);
        const explicacion = explicarErrorGemini(r.status, error, modelo);
        if (explicacion && r.status !== 404) throw new ServiceUnavailableException(explicacion);
        if (r.status === 400 && !explicacion && conEsquema) {
          // Si Google rechaza el esquema, se pide sin él: el prompt ya describe el formato y la respuesta se limpia igual.
          conEsquema = false;
          continue;
        }
        if (r.status >= 500 && intento === 0) {
          await new Promise((ok) => setTimeout(ok, 1500));
          continue;
        }
        break;
      }
      if (res) break;
    }

    if (!res) {
      if (ultimo.status === 429) throw new BadGatewayException("Se alcanzó el límite gratis de la IA por ahora. Intenta en un minuto.");
      if (ultimo.status >= 500)
        throw new BadGatewayException("La IA de Google está saturada en este momento. Intenta en unos minutos o llena los datos a mano.");
      if (ultimo.status === 0) throw new BadGatewayException("La IA tardó demasiado. Intenta otra vez.");
      throw new BadGatewayException(
        `La IA no pudo analizar la foto (Google respondió ${ultimo.status}${detalleGemini(ultimo.error)}). Llena los datos a mano o intenta otra vez.`,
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

  /** Devuelve null si Gemini no respondió a tiempo. */
  private async llamar(apiKey: string, modelo: string, cuerpo: unknown): Promise<Response | null> {
    try {
      return await fetch(`${URL_GEMINI}/${modelo}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
        body: JSON.stringify(cuerpo),
      });
    } catch (e) {
      this.logger.warn(`Gemini (${modelo}) no respondió: ${(e as Error).message}`);
      return null;
    }
  }

  private async descargar(url: string) {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS) }).catch(() => null);
    if (!res?.ok) throw new BadRequestException("No se pudo leer la foto en Cloudinary.");
    return Buffer.from(await res.arrayBuffer()).toString("base64");
  }
}
