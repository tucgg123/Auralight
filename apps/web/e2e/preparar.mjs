// Deja la base de pruebas como nueva: aplica las migraciones, vacía las tablas y carga
// las piezas de ejemplo + un administrador. Playwright lo corre justo antes de arrancar la API
// (y antes de compilar la web, para que las páginas se generen con estos datos).
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const API = join(dirname(fileURLToPath(import.meta.url)), "../../api");
const BASE_DATOS = process.env.DATABASE_URL;
const VACIAR = 'TRUNCATE "publicacion","promocion","suscripcion_aviso","venta","reserva","imagen","producto","feria","categoria","admin" RESTART IDENTITY CASCADE;';

const nombre = new URL(BASE_DATOS).pathname;
if (!/test|e2e/.test(nombre)) {
  throw new Error(`Por seguridad, la base de E2E debe tener "test" o "e2e" en el nombre (es ${nombre}).`);
}
execSync("pnpm exec prisma migrate deploy", { cwd: API, stdio: "inherit" });
execSync("pnpm exec prisma db execute --stdin --schema prisma/schema.prisma", { cwd: API, input: VACIAR });
execSync("pnpm exec ts-node --transpile-only prisma/seed.ts", {
  cwd: API,
  stdio: "inherit",
  env: { ...process.env, SEED_EJEMPLOS: "1", ADMIN_NOMBRE: "E2E" },
});
