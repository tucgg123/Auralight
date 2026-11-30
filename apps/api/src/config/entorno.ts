/**
 * Lee y valida las variables de entorno al arrancar.
 * Si falta algo obligatorio, la API no inicia y dice qué falta.
 */
export interface Entorno {
  puerto: number;
  databaseUrl: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  webOrigins: string[];
  cloudinary: { cloudName: string; apiKey: string; apiSecret: string; folder: string } | null;
  /** Gemini es opcional: sin la key, el botón de sugerencias del panel avisa que no está activo. */
  gemini: { apiKey: string; modelo: string } | null;
  /** Peticiones por minuto que acepta cada IP. Las pruebas E2E lo suben: todo llega desde la misma máquina. */
  limitePorMinuto: number;
  /** Secreto del cron que libera reservas vencidas. Sin él, ese endpoint responde 503. */
  cronSecret: string | null;
  /** Cuánto dura una reserva hecha desde la web (minutos). */
  reservaMinutos: number;
  /**
   * Resend, para los avisos por correo de piezas nuevas. Opcional: sin RESEND_API_KEY
   * el formulario de suscripción responde que los avisos aún no están activos.
   */
  resend: { apiKey: string; remitente: string } | null;
  /** URL del sitio web, para los enlaces de los correos (piezas, confirmar, darse de baja). */
  sitioUrl: string;
  /** URL pública de esta API (Render la da sola en RENDER_EXTERNAL_URL). Para la baja con un clic del correo. */
  apiUrlPublica: string | null;
  /**
   * Claves VAPID para los avisos push al celular del administrador. Opcionales: sin ellas,
   * el panel dice que los avisos no están activos y las reservas funcionan igual.
   */
  avisos: { clavePublica: string; clavePrivada: string; contacto: string } | null;
}

export function cargarEntorno(env: NodeJS.ProcessEnv = process.env): Entorno {
  const faltan = ["DATABASE_URL", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"].filter((k) => !env[k]);
  if (faltan.length) {
    throw new Error(`Faltan variables de entorno: ${faltan.join(", ")}. Revisa .env.example.`);
  }
  for (const k of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"]) {
    if ((env[k] ?? "").length < 16) throw new Error(`${k} debe tener al menos 16 caracteres.`);
  }

  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = env;
  const cloudinary =
    CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET
      ? {
          cloudName: CLOUDINARY_CLOUD_NAME,
          apiKey: CLOUDINARY_API_KEY,
          apiSecret: CLOUDINARY_API_SECRET,
          folder: env.CLOUDINARY_FOLDER || "auralight",
        }
      : null;

  const webOrigins = (env.WEB_ORIGIN ?? "http://localhost:3000")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  const sinBarra = (u: string) => u.replace(/\/+$/, "");
  const apiPublica = env.API_PUBLIC_URL || env.RENDER_EXTERNAL_URL;

  return {
    puerto: Number(env.PORT ?? 4000),
    databaseUrl: env.DATABASE_URL!,
    jwtAccessSecret: env.JWT_ACCESS_SECRET!,
    jwtRefreshSecret: env.JWT_REFRESH_SECRET!,
    webOrigins,
    cloudinary,
    gemini: env.GEMINI_API_KEY
      ? { apiKey: env.GEMINI_API_KEY, modelo: env.GEMINI_MODEL || "gemini-flash-latest" }
      : null,
    limitePorMinuto: enteroEntre(env.LIMITE_PETICIONES_POR_MINUTO, 10, 100_000, 120),
    cronSecret: env.CRON_SECRET && env.CRON_SECRET.length >= 16 ? env.CRON_SECRET : null,
    reservaMinutos: enteroEntre(env.RESERVA_MINUTOS, 5, 24 * 60, 30),
    resend: env.RESEND_API_KEY
      ? { apiKey: env.RESEND_API_KEY, remitente: env.AVISOS_REMITENTE || "Auralight <onboarding@resend.dev>" }
      : null,
    sitioUrl: sinBarra(env.SITIO_URL || webOrigins[0] || "http://localhost:3000"),
    apiUrlPublica: apiPublica ? sinBarra(apiPublica) : null,
    avisos:
      env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY
        ? {
            clavePublica: env.VAPID_PUBLIC_KEY.trim(),
            clavePrivada: env.VAPID_PRIVATE_KEY.trim(),
            contacto: contactoVapid(env.VAPID_SUBJECT || env.ADMIN_EMAIL),
          }
        : null,
  };
}

function enteroEntre(valor: string | undefined, min: number, max: number, porDefecto: number) {
  const n = Number(valor);
  return Number.isInteger(n) && n >= min && n <= max ? n : porDefecto;
}

/** Los servicios de push piden un contacto (mailto: o https:) por si hay problemas con los envíos. */
function contactoVapid(valor: string | undefined) {
  const v = (valor ?? "").trim();
  if (/^(mailto:|https:\/\/)/.test(v)) return v;
  return v.includes("@") ? `mailto:${v}` : "https://auralightt.vercel.app";
}

export const ENTORNO = Symbol("ENTORNO");
