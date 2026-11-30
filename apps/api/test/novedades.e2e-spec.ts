import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as argon2 from "argon2";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { configurarApp } from "../src/configurar-app";
import { PrismaService } from "../src/prisma/prisma.service";

/**
 * Fase 4: avisos por correo de piezas nuevas. Resend se simula: se intercepta fetch y se revisa qué se le mandó.
 */
describe("Avisos de piezas nuevas (integración)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let ip = 1;
  let respuestaResend = 200;
  const enviados: { url: string; cuerpo: unknown }[] = [];

  const http = () => request(app.getHttpServer());
  const persona = () => ({ "X-Forwarded-For": `10.9.0.${ip++}` });
  const cron = (secreto = process.env.CRON_SECRET) => http().post("/internal/novedades/enviar").set({ Authorization: `Bearer ${secreto}` });

  async function crearPieza(nombre: string) {
    const r = await http()
      .post("/admin/productos")
      .set({ Authorization: `Bearer ${token}` })
      .send({ nombre, categoria: "anillos", material: "Plata 925", precio: 52000 })
      .expect(201);
    return r.body as { id: string; codigo: string };
  }

  /** Hace como si las piezas pendientes se hubieran subido hace dos horas. */
  async function envejecerPendientes() {
    await prisma.$executeRawUnsafe(
      `UPDATE "producto" SET "creado_en" = now() - interval '2 hours', "actualizado_en" = now() - interval '2 hours' WHERE "avisado_en" IS NULL`,
    );
  }

  beforeAll(async () => {
    const fetchReal = global.fetch;
    jest.spyOn(global, "fetch").mockImplementation(async (entrada, init) => {
      const url = String(entrada);
      if (!url.startsWith("https://api.resend.com")) return fetchReal(entrada, init);
      enviados.push({ url, cuerpo: JSON.parse(String(init?.body)) });
      return new Response(JSON.stringify({ id: "x" }), { status: respuestaResend });
    });

    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.$executeRawUnsafe(
      'TRUNCATE "suscriptor","venta","reserva","imagen","producto","feria","categoria","admin" RESTART IDENTITY CASCADE',
    );
    await prisma.categoria.create({ data: { slug: "anillos", nombre: "Anillos", singular: "anillo", prefijoCodigo: "A" } });
    await prisma.admin.create({
      data: { email: "admin@prueba.co", nombre: "Prueba", hashContrasena: await argon2.hash("clave-segura-123") },
    });
    token = (await http().post("/auth/login").send({ email: "admin@prueba.co", contrasena: "clave-segura-123" })).body.accessToken;
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  beforeEach(() => {
    enviados.length = 0;
    respuestaResend = 200;
  });

  it("suscribirse manda un correo para confirmar, y no lo repite enseguida", async () => {
    const r = await http().post("/novedades/suscribir").set(persona()).send({ email: "  Cliente@Correo.com " }).expect(200);
    expect(r.body.ok).toBe(true);

    const s = await prisma.suscriptor.findUniqueOrThrow({ where: { email: "cliente@correo.com" } });
    expect(s.confirmadoEn).toBeNull();
    expect(enviados).toHaveLength(1);
    const correo = enviados[0].cuerpo as { to: string[]; from: string; html: string };
    expect(correo.to).toEqual(["cliente@correo.com"]);
    expect(correo.from).toBe("Auralight <avisos@auralight.test>");
    expect(correo.html).toContain(`https://tienda.test/avisos/confirmar?token=${s.token}`);

    await http().post("/novedades/suscribir").set(persona()).send({ email: "cliente@correo.com" }).expect(200);
    expect(enviados).toHaveLength(1);
  });

  it("rechaza correos inválidos y enlaces falsos", async () => {
    await http().post("/novedades/suscribir").set(persona()).send({ email: "no-es-correo" }).expect(400);
    await http().post("/novedades/confirmar").send({ token: "x".repeat(32) }).expect(404);
    await http().post("/novedades/confirmar").send({ token: "corto" }).expect(400);
  });

  it("confirmar deja a la persona en la lista", async () => {
    const s = await prisma.suscriptor.findUniqueOrThrow({ where: { email: "cliente@correo.com" } });
    const r = await http().post("/novedades/confirmar").send({ token: s.token }).expect(200);
    expect(r.body.email).toBe("cl•••@correo.com");
    expect((await prisma.suscriptor.findUniqueOrThrow({ where: { id: s.id } })).confirmadoEn).not.toBeNull();
  });

  it("el cron exige el secreto", async () => {
    await cron("secreto-equivocado-0000000").expect(401);
  });

  it("espera a que se terminen de subir piezas y luego manda un solo correo con todas", async () => {
    // Alguien que no confirmó no recibe nada.
    await http().post("/novedades/suscribir").set(persona()).send({ email: "sin-confirmar@correo.com" }).expect(200);
    enviados.length = 0;

    await crearPieza("Anillo Luna");
    await crearPieza("Anillo Sol");
    const esperando = await cron().expect(200);
    expect(esperando.body.enviado).toBe(false);
    expect(esperando.body.piezas).toBe(2);
    expect(enviados).toHaveLength(0);

    await envejecerPendientes();
    const r = await cron().expect(200);
    expect(r.body).toMatchObject({ enviado: true, piezas: 2, suscriptores: 1, enviados: 1 });
    expect(enviados).toHaveLength(1);
    const correo = enviados[0].cuerpo as { to: string[]; subject: string; html: string; headers: Record<string, string> };
    expect(correo.to).toEqual(["cliente@correo.com"]);
    expect(correo.subject).toBe("Llegaron 2 piezas nuevas en Auralight");
    expect(correo.html).toContain("Anillo Luna");
    expect(correo.headers["List-Unsubscribe"]).toMatch(/^<https:\/\/api\.tienda\.test\/novedades\/baja\?token=/);
    expect(correo.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");

    // Las mismas piezas no se vuelven a anunciar.
    enviados.length = 0;
    expect((await cron().expect(200)).body.enviado).toBe(false);
    expect(enviados).toHaveLength(0);
  });

  it("las piezas ocultas no se anuncian hasta que se publican", async () => {
    const p = await crearPieza("Anillo Escondido");
    const estado = (e: string) =>
      http().patch(`/admin/productos/${p.id}/estado`).set({ Authorization: `Bearer ${token}` }).send({ estado: e }).expect(200);
    await estado("OCULTA");
    await envejecerPendientes();
    expect((await cron().expect(200)).body.motivo).toBe("No hay piezas nuevas.");
    await estado("DISPONIBLE");
    await envejecerPendientes();
    expect((await cron().expect(200)).body.enviado).toBe(true);
  });

  it("si Resend falla, las piezas quedan pendientes para la próxima vuelta", async () => {
    const p = await crearPieza("Anillo Reintento");
    await envejecerPendientes();
    respuestaResend = 500;
    await cron().expect(502);
    expect((await prisma.producto.findUniqueOrThrow({ where: { id: p.id } })).avisadoEn).toBeNull();

    respuestaResend = 200;
    expect((await cron().expect(200)).body.enviado).toBe(true);
  });

  it("el panel ve cuántas personas reciben avisos", async () => {
    await http().get("/admin/novedades").expect(401);
    const r = await http().get("/admin/novedades").set({ Authorization: `Bearer ${token}` }).expect(200);
    expect(r.body).toEqual({ activo: true, suscriptores: 1, piezasPorAvisar: 0 });
  });

  it("darse de baja con un clic desde el correo (Gmail) y desde la página", async () => {
    const s = await prisma.suscriptor.findUniqueOrThrow({ where: { email: "cliente@correo.com" } });
    await http()
      .post(`/novedades/baja?token=${s.token}`)
      .type("form")
      .send("List-Unsubscribe=One-Click")
      .expect(200);
    expect((await prisma.suscriptor.findUniqueOrThrow({ where: { id: s.id } })).bajaEn).not.toBeNull();
    // Repetir no falla.
    await http().post("/novedades/baja").send({ token: s.token }).expect(200);

    await crearPieza("Anillo Nadie");
    await envejecerPendientes();
    const r = await cron().expect(200);
    expect(r.body).toMatchObject({ enviado: true, suscriptores: 0 });
    expect(enviados).toHaveLength(0);
  });

  it("volver a suscribirse después de la baja pide confirmar otra vez", async () => {
    await prisma.suscriptor.updateMany({ data: { confirmacionEnviadaEn: null } });
    await http().post("/novedades/suscribir").set(persona()).send({ email: "cliente@correo.com" }).expect(200);
    const s = await prisma.suscriptor.findUniqueOrThrow({ where: { email: "cliente@correo.com" } });
    expect(s.bajaEn).toBeNull();
    expect(s.confirmadoEn).toBeNull();
    expect(enviados).toHaveLength(1);
  });
});
