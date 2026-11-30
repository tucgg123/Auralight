import { defineConfig, devices } from "@playwright/test";
import { ADMIN, BASE_DATOS, PUERTO_API, PUERTO_WEB } from "./e2e/datos";

/**
 * Pruebas de punta a punta: levantan la API (con una base de datos SOLO de pruebas) y la web,
 * y las recorren con un navegador real, como lo haría un cliente o el administrador.
 *
 *   pnpm --filter api build && pnpm --filter web e2e
 *
 * Antes de arrancar, se vacía la base de pruebas y se cargan las piezas de ejemplo (e2e/preparar.mjs),
 * y la web se compila apuntando a la API de prueba.
 * E2E_DATABASE_URL debe apuntar a una base cuyo nombre contenga "test" o "e2e": sus datos se borran en cada corrida.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PUERTO_WEB}`,
    locale: "es-CO",
    trace: "retain-on-failure",
    // El aviso de privacidad ya respondido, para que no tape botones. La prueba del aviso usa un navegador limpio.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: `http://localhost:${PUERTO_WEB}`,
          localStorage: [
            {
              name: "auralight:privacidad",
              value: JSON.stringify({ version: 1, funcionales: true, fecha: "2026-11-30T00:00:00.000Z" }),
            },
          ],
        },
      ],
    },
  },
  projects: [
    // El sitio público se prueba en celular (de ahí llega la mayoría de clientes) y en escritorio.
    { name: "celular", use: { ...devices["Pixel 7"] }, testMatch: /publico\.spec\.ts/ },
    { name: "escritorio", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: [
    {
      command: "node ../web/e2e/preparar.mjs && node dist/main.js",
      cwd: "../api",
      timeout: 120_000,
      port: PUERTO_API,
      reuseExistingServer: !process.env.CI,
      env: {
        PORT: String(PUERTO_API),
        DATABASE_URL: BASE_DATOS,
        JWT_ACCESS_SECRET: "e2e-access-secret-0123456789",
        JWT_REFRESH_SECRET: "e2e-refresh-secret-0123456789",
        WEB_ORIGIN: `http://localhost:${PUERTO_WEB}`,
        ADMIN_EMAIL: ADMIN.email,
        ADMIN_PASSWORD: ADMIN.contrasena,
        // La compilación de la web y las pruebas llegan todas desde la misma IP: sin esto se topan con el límite.
        LIMITE_PETICIONES_POR_MINUTO: "5000",
      },
    },
    {
      command: `pnpm exec next build && pnpm exec next start -p ${PUERTO_WEB}`,
      port: PUERTO_WEB,
      timeout: 300_000,
      reuseExistingServer: !process.env.CI,
      env: { API_URL: `http://localhost:${PUERTO_API}`, NEXT_PUBLIC_SITE_URL: `http://localhost:${PUERTO_WEB}` },
    },
  ],
});
