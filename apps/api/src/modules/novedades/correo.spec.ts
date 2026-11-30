import { correoConfirmacion, correoPiezasNuevas, escapar, MAX_PIEZAS_EN_CORREO, tocaEnviar } from "./correo";
import { ocultarEmail } from "./novedades.service";

const HORA = 60 * 60_000;
const ahora = new Date("2026-12-01T15:00:00Z");
const hace = (ms: number) => new Date(ahora.getTime() - ms);

describe("tocaEnviar", () => {
  it("no envía si no hay piezas", () => {
    expect(tocaEnviar([], ahora)).toBe(false);
  });

  it("espera mientras se están subiendo piezas (la última hace menos de una hora)", () => {
    expect(tocaEnviar([{ creadoEn: hace(2 * HORA), actualizadoEn: hace(2 * HORA) }, { creadoEn: hace(10 * 60_000), actualizadoEn: hace(10 * 60_000) }], ahora)).toBe(false);
  });

  it("envía cuando la última pieza lleva una hora quieta", () => {
    expect(tocaEnviar([{ creadoEn: hace(3 * HORA), actualizadoEn: hace(HORA) }], ahora)).toBe(true);
  });

  it("envía de todas formas si la primera pieza lleva un día esperando", () => {
    expect(tocaEnviar([{ creadoEn: hace(25 * HORA), actualizadoEn: hace(5 * 60_000) }], ahora)).toBe(true);
  });
});

describe("correos", () => {
  const pieza = (n: number) => ({ codigo: `A-${100 + n}`, nombre: `Anillo ${n}`, precio: 45000, material: "Plata 925", foto: null });

  it("el de confirmación lleva el enlace", () => {
    const c = correoConfirmacion("https://tienda.test/avisos/confirmar?token=abc");
    expect(c.html).toContain("https://tienda.test/avisos/confirmar?token=abc");
    expect(c.texto).toContain("https://tienda.test/avisos/confirmar?token=abc");
  });

  it("el de piezas nuevas muestra precio, enlace y baja", () => {
    const c = correoPiezasNuevas([pieza(1)], "https://tienda.test", "https://tienda.test/avisos/baja?token=x");
    expect(c.asunto).toBe("Llegó una pieza nueva en Auralight");
    expect(c.html).toContain("https://tienda.test/pieza/A-101");
    expect(c.html).toMatch(/45\.000/);
    expect(c.html).toContain("https://tienda.test/avisos/baja?token=x");
  });

  it("muestra como máximo 12 piezas y manda al catálogo", () => {
    const piezas = Array.from({ length: 15 }, (_, i) => pieza(i));
    const c = correoPiezasNuevas(piezas, "https://tienda.test", "https://tienda.test/b");
    expect(c.asunto).toBe("Llegaron 15 piezas nuevas en Auralight");
    expect(c.html.match(/\/pieza\//g)?.length).toBe(MAX_PIEZAS_EN_CORREO); // sin foto: un enlace por pieza
    expect(c.html).toContain("Ver todas en el catálogo");
  });

  it("escapa el HTML de los nombres", () => {
    expect(escapar('<b>"x"</b>')).toBe("&lt;b&gt;&quot;x&quot;&lt;/b&gt;");
    const c = correoPiezasNuevas([{ ...pieza(1), nombre: "<script>" }], "https://t", "https://t/b");
    expect(c.html).not.toContain("<script>");
  });

  it("oculta parte del correo", () => {
    expect(ocultarEmail("santiago@gmail.com")).toBe("sa•••@gmail.com");
  });
});
