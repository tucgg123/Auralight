/** Valores compartidos por la configuración y las pruebas E2E. */
export const PUERTO_API = 4100;
export const PUERTO_WEB = 3100;
export const ADMIN = { email: "e2e@auralight.co", contrasena: "clave-e2e-segura" };
export const BASE_DATOS = process.env.E2E_DATABASE_URL ?? "postgresql://auralight:auralight@localhost:5432/auralight_e2e";
