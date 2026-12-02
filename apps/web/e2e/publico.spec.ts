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

test.describe("carrito y lista de deseos", () => {
  test("guardar piezas, pasarlas al carrito y pedirlas todas en un solo WhatsApp", async ({ page }, info) => {
    // Cada proyecto (celular / escritorio) usa piezas distintas: el pedido las deja apartadas.
    const [a, b] = info.project.name === "celular" ? ["M-013", "R-007"] : ["M-012", "R-006"];
    // WhatsApp se abre en otra pestaña: se anota la URL en vez de abrirla.
    await page.addInitScript(() => {
      const w = window as unknown as { abiertos: string[] };
      w.abiertos = [];
      window.open = (url?: string | URL) => {
        w.abiertos.push(String(url));
        return null;
      };
    });

    // La lista de deseos funciona sin cuenta, también con una pieza apartada por otra persona.
    await page.goto("/pieza/C-018");
    await page.getByRole("button", { name: "Guardar para después" }).click();
    await expect(page.getByRole("button", { name: "Guardada en tu lista" })).toBeVisible();
    await page.goto("/catalogo");
    await page.getByRole("button", { name: /Guardar .* en tu lista de deseos/ }).first().click();
    await expect(page.getByRole("link", { name: "Lista de deseos (2)" })).toBeVisible();

    // Dos piezas al carrito desde su página.
    for (const codigo of [a, b]) {
      await page.goto(`/pieza/${codigo}`);
      await page.getByRole("button", { name: "Agregar al carrito" }).click();
      await expect(page.getByRole("link", { name: /En tu carrito/ })).toBeVisible();
    }
    // Y la apartada, desde la lista de deseos.
    await page.goto("/deseos");
    await expect(page.getByText("Collar Luna")).toBeVisible();
    await page.getByRole("button", { name: "Agregar Collar Luna al carrito" }).click();
    await expect(page.getByRole("link", { name: "Carrito (3)" })).toBeVisible();

    await page.goto("/carrito");
    await expect(page.getByText("Alguien la está apartando")).toBeVisible();
    await page.getByRole("button", { name: "Hacer el pedido" }).click();
    await expect(page.getByText("¡Te apartamos las 2 piezas!")).toBeVisible();
    await expect(page.getByText(/Una pieza ya no estaba disponible/)).toBeVisible();

    const abiertos = await page.evaluate(() => (window as unknown as { abiertos: string[] }).abiertos);
    expect(abiertos).toHaveLength(1);
    const mensaje = decodeURIComponent(new URL(abiertos[0]).searchParams.get("text") ?? "");
    expect(mensaje).toContain("quiero estas 2 piezas");
    expect(mensaje).toContain(`#${a}`);
    expect(mensaje).toContain(`#${b}`);
    expect(mensaje).not.toContain("C-018");
    expect(mensaje).toMatch(/Total: \$\s?\d/);
    expect(mensaje).toContain("Acabo de apartarlas en la página.");
    // Las fotos van en un enlace al pedido (WhatsApp no deja adjuntar fotos desde la web).
    const fotos = mensaje.match(/https?:\/\/\S+\/pedido\/\S+/)?.[0];
    expect(fotos).toBeTruthy();
    await page.goto(new URL(fotos!).pathname);
    await expect(page.getByRole("heading", { name: "Pedido de 2 piezas" })).toBeVisible();
    await expect(page.getByText(`#${a}`)).toBeVisible();

    // El carrito queda vacío, pero si el cliente se va sin escribir, al volver encuentra sus piezas.
    await expect(page.getByRole("link", { name: "Carrito", exact: true })).toBeVisible();
    await page.goto("/carrito");
    await expect(page.getByRole("heading", { name: "Tienes 2 piezas apartadas" })).toBeVisible();
    const reabrir = await page.getByRole("link", { name: "Escribir por WhatsApp" }).getAttribute("href");
    expect(decodeURIComponent(new URL(reabrir!).searchParams.get("text") ?? "")).toContain(`#${a}`);
    // En la página de la pieza la ve como suya, no como «alguien la está apartando».
    await page.goto(`/pieza/${a}`);
    await expect(page.getByText("Esta pieza la tienes apartada tú")).toBeVisible();
  });
});

test.describe("reserva a prueba de errores", () => {
  test("aparta, se va sin escribir y vuelve: la ve como suya, puede escribir o soltarla", async ({ page, browser }, info) => {
    const codigo = info.project.name === "celular" ? "C-021" : "C-020";
    await page.addInitScript(() => {
      const w = window as unknown as { abiertos: string[] };
      w.abiertos = [];
      window.open = (url?: string | URL) => {
        w.abiertos.push(String(url));
        return null;
      };
    });

    await page.goto(`/pieza/${codigo}`);
    await page.getByRole("button", { name: "Lo quiero" }).click();
    await expect(page.getByText("¡Te la apartamos!")).toBeVisible({ timeout: 20_000 });

    // Se va a ver otras piezas: un aviso le recuerda que la tiene apartada.
    await page.goto("/catalogo");
    await expect(page.getByRole("link", { name: /Tienes «.+» apartada hasta las/ })).toBeVisible();

    // Vuelve a la pieza (o recarga): es suya, con WhatsApp a mano. Nada de «alguien la está apartando».
    await page.goto(`/pieza/${codigo}`);
    await page.reload();
    await expect(page.getByText("Esta pieza la tienes apartada tú")).toBeVisible();
    await expect(page.getByText("Alguien la está apartando")).toHaveCount(0);
    const enlace = await page.getByRole("link", { name: "Escribir por WhatsApp" }).getAttribute("href");
    expect(decodeURIComponent(new URL(enlace!).searchParams.get("text") ?? "")).toContain("Acabo de apartar la pieza");

    // Se arrepiente: la suelta (con confirmación) y la pieza queda libre otra vez.
    await page.getByRole("button", { name: "Ya no la quiero, soltarla" }).click();
    await page.getByRole("button", { name: "Sí, soltarla" }).click();
    await expect(page.getByText("Listo, la soltamos.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Lo quiero" })).toBeVisible();

    // Otra persona ya puede apartarla.
    const otra = await browser.newContext();
    const pagina = await otra.newPage();
    await pagina.addInitScript(() => {
      window.open = () => null;
    });
    await pagina.goto(`/pieza/${codigo}`);
    await pagina.getByRole("button", { name: "Lo quiero" }).click();
    await expect(pagina.getByText("¡Te la apartamos!")).toBeVisible({ timeout: 20_000 });
    await otra.close();
  });
});

test.describe("privacidad y textos legales", () => {
  // Navegador limpio: sin la preferencia ya guardada.
  test.use({ storageState: { cookies: [], origins: [] } });

  test("el aviso de privacidad sale una vez y permite no recordar el carrito", async ({ page }) => {
    await page.goto("/pieza/A-041");
    const aviso = page.getByRole("region", { name: "Aviso de privacidad" });
    await expect(aviso).toBeVisible();
    await expect(aviso).toContainText("No usamos cookies de publicidad");

    await aviso.getByRole("button", { name: "Solo lo necesario" }).click();
    await expect(aviso).toHaveCount(0);

    // La lista de deseos funciona en esta pestaña, pero no queda guardada en el navegador.
    await page.getByRole("button", { name: "Guardar para después" }).click();
    await expect(page.getByRole("button", { name: "Guardada en tu lista" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("auralight:deseos"))).toBeNull();

    // Al recargar, el aviso no vuelve a salir y la lista empezó de cero.
    await page.reload();
    await expect(page.getByRole("button", { name: "Guardar para después" })).toBeVisible();
    await expect(aviso).toHaveCount(0);

    // Desde el pie se puede volver a activar.
    await page.getByRole("button", { name: "Preferencias de privacidad" }).click();
    await aviso.getByRole("checkbox").check();
    await aviso.getByRole("button", { name: "Guardar preferencias" }).click();
    await page.getByRole("button", { name: "Guardar para después" }).click();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("auralight:deseos"))).toContain("A-041");
  });

  test("términos y política de privacidad están publicados y enlazados", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Aceptar", exact: true }).click();
    await page.getByRole("link", { name: "Política de privacidad" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("tratamiento de datos personales");
    await expect(page.getByText(/Ley\s+1581 de 2012/).first()).toBeVisible();

    await page.goto("/terminos");
    await expect(page.getByRole("heading", { name: "5. Derecho de retracto" })).toBeVisible();
  });

  test("el sitio responde con cabeceras de seguridad", async ({ request }) => {
    const r = await request.get("/");
    const h = r.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-powered-by"]).toBeUndefined();
  });
});
