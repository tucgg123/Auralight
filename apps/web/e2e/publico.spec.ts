import { expect, test } from "@playwright/test";

test.describe("sitio público", () => {
  test("del inicio al catálogo, filtrar y abrir una pieza", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Auralight/);

    await page.goto("/catalogo");
    await expect(page.getByRole("heading", { level: 1, name: "Catálogo" })).toBeVisible();
    await expect(page.getByText("Anillo Negro Mate")).toBeVisible();

    // Filtrar por categoría deja solo los anillos.
    await page.getByRole("button", { name: "Anillos", exact: true }).click();
    await expect(page).toHaveURL(/categoria=anillos/);
    await expect(page.getByText("Collar Punto de Luz")).toHaveCount(0);
    await expect(page.getByText("Anillo Serpiente Esmeralda")).toBeVisible();

    await page.getByText("Anillo Serpiente Esmeralda").click();
    await expect(page).toHaveURL(/\/pieza\/A-041$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Anillo Serpiente Esmeralda");
    await expect(page.getByRole("link", { name: "Lo quiero" }).or(page.getByRole("button", { name: "Lo quiero" }))).toBeVisible();
  });

  test("las piezas vendidas no se pueden pedir", async ({ page }) => {
    await page.goto("/pieza/C-017");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Collar Sol");
    // «Lo quiero» puede ser enlace (WhatsApp directo) o botón (reserva): no debe existir de ninguna forma.
    await expect(page.getByRole("link", { name: "Lo quiero" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Lo quiero" })).toHaveCount(0);
  });

  test("una pieza que no existe responde 404", async ({ page }) => {
    const r = await page.goto("/pieza/Z-999");
    expect(r?.status()).toBe(404);
  });
});

test.describe("SEO", () => {
  test("cada pieza tiene título, descripción, Open Graph y datos para Google", async ({ page, request }) => {
    await page.goto("/pieza/A-042");
    await expect(page).toHaveTitle("Anillo Negro Mate · Auralight");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Pieza única #A-042/);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /^Anillo Negro Mate · \$\s?18\.000$/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/pieza\/A-042$/);

    // La imagen que se ve al compartir por WhatsApp o Instagram existe y es un PNG.
    const og = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(og).toBeTruthy();
    const imagen = await request.get(og!);
    expect(imagen.ok()).toBe(true);
    expect(imagen.headers()["content-type"]).toBe("image/png");

    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const producto = ld.map((t) => JSON.parse(t)).find((d) => d["@type"] === "Product");
    expect(producto).toMatchObject({
      sku: "A-042",
      offers: { price: 18000, priceCurrency: "COP", availability: "https://schema.org/InStock" },
    });
  });

  test("sitemap.xml lista las piezas y robots.txt oculta el panel", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/pieza/A-042</loc>");
    expect(sitemap).toContain("/catalogo</loc>");

    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toContain("Sitemap: ");
  });
});
