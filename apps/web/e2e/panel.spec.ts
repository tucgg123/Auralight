import { expect, test, type Page } from "@playwright/test";
import { ADMIN } from "./datos";

/**
 * Espera a que React tome control de la página (hidratación). Si se escribe o se toca algo antes,
 * React puede perder lo escrito o el clic, y la prueba falla por casualidad según la velocidad de la máquina.
 */
async function esperarHidratacion(page: Page) {
  await page.waitForFunction(() => {
    const boton = document.querySelector("main button, form button, header button");
    return !!boton && Object.keys(boton).some((k) => k.startsWith("__reactProps"));
  });
}

async function entrar(page: Page) {
  await page.goto("/admin/login");
  await esperarHidratacion(page);
  await page.getByLabel("Correo").fill(ADMIN.email);
  await page.getByLabel("Contraseña").fill(ADMIN.contrasena);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/admin\/piezas$/, { timeout: 20_000 });
}

test.describe("panel de administración", () => {
  test("sin sesión, el panel manda al login", async ({ page }) => {
    await page.goto("/admin/estadisticas");
    await esperarHidratacion(page);
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("una contraseña equivocada no entra", async ({ page }) => {
    await page.goto("/admin/login");
    await esperarHidratacion(page);
    await page.getByLabel("Correo").fill(ADMIN.email);
    await page.getByLabel("Contraseña").fill("no-es-la-clave");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("crear una pieza, verla en el sitio, venderla y verla en estadísticas", async ({ page }) => {
    test.setTimeout(90_000);
    await entrar(page);

    // Crear
    await page.goto("/admin/piezas/nueva");
    await esperarHidratacion(page);
    await page.getByLabel("Precio").fill("31000");
    await page.getByLabel("Categoría").selectOption("anillos");
    await page.getByText("Mujer", { exact: true }).click();
    await page.getByLabel("Nombre").fill("Anillo Prueba Luna");
    await page.getByLabel("Material").fill("Plata 925");
    await page.getByRole("button", { name: "Publicar pieza" }).click();
    await expect(page).toHaveURL(/\/admin\/piezas\/[0-9a-f-]{36}\?nueva=1/, { timeout: 20_000 });
    const urlPieza = page.url();
    // El código se asigna solo (A-043 en una base recién cargada; otro si la prueba se repite).
    const codigo = (await page.getByText(/^#A-\d{3}$/).first().textContent())!.slice(1);

    // Aparece en el sitio público
    await page.goto(`/pieza/${codigo}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Anillo Prueba Luna");

    // Vender por Instagram
    await page.goto(urlPieza);
    await esperarHidratacion(page);
    const instagram = page.getByRole("button", { name: "Instagram", exact: true });
    await instagram.click();
    await expect(instagram).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Marcar como vendida" }).click();
    await expect(page.getByText("¡Venta registrada!")).toBeVisible({ timeout: 15_000 });

    // Ya está en la galería de vendidas
    await page.goto("/vendidas");
    await expect(page.getByText("Anillo Prueba Luna")).toBeVisible();

    // Y cuenta en las estadísticas de este mes
    await page.goto("/admin/estadisticas");
    await esperarHidratacion(page);
    await expect(page.getByRole("heading", { level: 1, name: "Estadísticas" })).toBeVisible();
    const canales = page.locator("section", { has: page.getByRole("heading", { name: "Por canal de venta" }) });
    await expect(canales.getByText("Instagram")).toBeVisible();
    await expect(canales.getByText("$31 mil")).toBeVisible();

    // Cambiar de periodo
    await page.getByRole("link", { name: "Todo", exact: true }).click();
    await expect(page).toHaveURL(/periodo=todo/, { timeout: 15_000 });
    await expect(page.getByRole("link", { name: "Todo", exact: true })).toHaveAttribute("aria-current", "page");
  });
});

test.describe("combos, promos y publicaciones", () => {
  test("armar un combo en el panel y pedirlo desde la tienda", async ({ page }) => {
    test.setTimeout(90_000);
    await entrar(page);

    await page.goto("/admin/promociones");
    await esperarHidratacion(page);
    // El primer bloque es el de crear; los de abajo son para editar los que ya existen.
    const nuevo = page.locator("details").first();
    await nuevo.getByLabel("Nombre").fill("Combo Prueba Gala");
    await nuevo.getByLabel("Buscar pieza").fill("Punto de Luz");
    await nuevo.getByRole("button", { name: /Collar Punto de Luz/ }).click();
    await nuevo.getByLabel("Buscar pieza").fill("Argolla");
    await nuevo.getByRole("button", { name: /Aretes Argolla Dorada/ }).click();
    await expect(nuevo.getByText("Por separado suman")).toBeVisible();
    await nuevo.getByLabel("Precio del combo").fill("45000");
    await nuevo.getByRole("button", { name: "Crear combo" }).click();
    await expect(page.locator("li summary", { hasText: "Combo Prueba Gala" })).toContainText("En la tienda", { timeout: 20_000 });

    await page.goto("/promos");
    const tarjeta = page.locator("article", { hasText: "Combo Prueba Gala" });
    await expect(tarjeta).toBeVisible();
    await expect(tarjeta.getByText("Ahorras")).toBeVisible();
    const enlace = await tarjeta.getByRole("link", { name: "Quiero este combo" }).getAttribute("href");
    const mensaje = decodeURIComponent(enlace!.split("text=")[1]);
    expect(mensaje).toContain("Combo Prueba Gala");
    expect(mensaje).toContain("#C-021");
    expect(mensaje).toContain("#R-006");
  });

  test("hacer una publicación y leerla en la tienda", async ({ page }) => {
    test.setTimeout(90_000);
    await entrar(page);

    await page.goto("/admin/publicaciones");
    await esperarHidratacion(page);
    const nueva = page.locator("details").first();
    await nueva.getByLabel("Título").fill("Novedades de prueba E2E");
    await nueva.getByRole("textbox", { name: /^Texto/ }).fill("Primer párrafo de la prueba.\n\nSegundo párrafo con más detalles.");
    await nueva.getByRole("button", { name: "Crear publicación" }).click();
    await expect(page.locator("li summary", { hasText: "Novedades de prueba E2E" })).toContainText("Publicada", { timeout: 20_000 });

    await page.goto("/publicaciones");
    await page.getByRole("link", { name: /Novedades de prueba E2E/ }).click();
    await expect(page).toHaveURL(/\/publicaciones\/novedades-de-prueba-e2e$/);
    await expect(page.getByRole("heading", { name: "Novedades de prueba E2E" })).toBeVisible();
    await expect(page.getByText("Segundo párrafo con más detalles.")).toBeVisible();
  });
});

test.describe("panel como app instalable", () => {
  test("el panel se puede instalar y la tienda no se toca", async ({ page, context }) => {
    // La tienda no trae el manifiesto de la app ni queda en manos del service worker.
    await page.goto("/");
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);

    await page.goto("/admin/login");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/app-admin/manifest.webmanifest");
    const alcance = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return reg.scope;
    });
    expect(alcance).toMatch(/\/admin$/);

    const manifiesto = await (await page.request.get("/app-admin/manifest.webmanifest")).json();
    expect(manifiesto.scope).toBe("/admin");
    expect(manifiesto.start_url).toBe("/admin");

    // Sin internet: pantalla amable en vez del error del navegador.
    await page.reload();
    await context.setOffline(true);
    await page.goto("/admin/reservas").catch(() => {});
    await expect(page.getByRole("heading", { name: "SIN CONEXIÓN" })).toBeVisible();
    await context.setOffline(false);

    // Con internet, el panel sigue pidiendo iniciar sesión como siempre (nada quedó guardado).
    await page.goto("/admin/reservas");
    await expect(page).toHaveURL(/\/admin\/login/);
  });
});
