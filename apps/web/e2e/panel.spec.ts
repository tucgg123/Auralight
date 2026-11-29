import { expect, test, type Page } from "@playwright/test";
import { ADMIN } from "./datos";

async function entrar(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Correo").fill(ADMIN.email);
  await page.getByLabel("Contraseña").fill(ADMIN.contrasena);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/admin\/piezas$/);
}

test.describe("panel de administración", () => {
  test("sin sesión, el panel manda al login", async ({ page }) => {
    await page.goto("/admin/estadisticas");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("una contraseña equivocada no entra", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Correo").fill(ADMIN.email);
    await page.getByLabel("Contraseña").fill("no-es-la-clave");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("crear una pieza, verla en el sitio, venderla y verla en estadísticas", async ({ page }) => {
    await entrar(page);

    // Crear
    await page.goto("/admin/piezas/nueva");
    await page.getByLabel("Precio").fill("31000");
    await page.getByLabel("Categoría").selectOption("anillos");
    await page.getByText("Mujer", { exact: true }).click();
    await page.getByLabel("Nombre").fill("Anillo Prueba Luna");
    await page.getByLabel("Material").fill("Plata 925");
    await page.getByRole("button", { name: "Publicar pieza" }).click();
    await expect(page).toHaveURL(/\/admin\/piezas\/[0-9a-f-]{36}\?nueva=1/);
    const urlPieza = page.url();
    await expect(page.getByText("A-043").first()).toBeVisible();

    // Aparece en el sitio público
    await page.goto("/pieza/A-043");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Anillo Prueba Luna");

    // Vender por Instagram
    await page.goto(urlPieza);
    await page.getByRole("button", { name: "Instagram", exact: true }).click();
    await page.getByRole("button", { name: "Marcar como vendida" }).click();
    await expect(page.getByText("¡Venta registrada!")).toBeVisible();

    // Ya está en la galería de vendidas
    await page.goto("/vendidas");
    await expect(page.getByText("Anillo Prueba Luna")).toBeVisible();

    // Y cuenta en las estadísticas de este mes
    await page.goto("/admin/estadisticas");
    await expect(page.getByRole("heading", { level: 1, name: "Estadísticas" })).toBeVisible();
    const canales = page.locator("section", { has: page.getByRole("heading", { name: "Por canal de venta" }) });
    await expect(canales.getByText("Instagram")).toBeVisible();
    await expect(canales.getByText("$31 mil")).toBeVisible();

    // Cambiar de periodo
    await page.getByRole("link", { name: "Todo", exact: true }).click();
    await expect(page).toHaveURL(/periodo=todo/);
    await expect(page.getByRole("link", { name: "Todo", exact: true })).toHaveAttribute("aria-current", "page");
  });
});
