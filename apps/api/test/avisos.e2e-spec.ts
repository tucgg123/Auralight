import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as argon2 from "argon2";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { configurarApp } from "../src/configurar-app";
import { ENVIAR_PUSH, type DestinoPush } from "../src/modules/avisos/avisos.service";
import { PrismaService } from "../src/prisma/prisma.service";

/** Avisos push al celular del administrador cuando entra una reserva. El envío real se reemplaza. */
describe("Avisos de reservas (integración)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let enviados: { destino: DestinoPush; contenido: { titulo: string; cuerpo: string; url: string } }[] = [];
  /** Endpoints que el servicio de push responde como «ya no existe» (410). */
  const muertos = new Set<string>();

  const http = () => request(app.getHttpServer());
  const auth = () => ({ Authorization: `Bearer ${token}` });
  const suscripcion = (n: number) => ({
    endpoint: `https://push.ejemplo.com/envio/${n}`,
    keys: { p256dh: `clave-${n}`, auth: `auth-${n}` },
  });
  /** Los avisos salen en segundo plano: se espera a que lleguen. */
  async function esperarEnvios(cantidad: number) {
    for (let i = 0; i < 50 && enviados.length < cantidad; i++) await new Promise((r) => setTimeout(r, 20));
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ENVIAR_PUSH)
      .useValue(async (destino: DestinoPush, contenido: string) => {
        if (muertos.has(destino.endpoint)) throw Object.assign(new Error("Gone"), { statusCode: 410 });
        enviados.push({ destino, contenido: JSON.parse(contenido) });
      })
      .compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.$executeRawUnsafe(
      'TRUNCATE "suscripcion_aviso","venta","reserva","imagen","producto","feria","categoria","admin" RESTART IDENTITY CASCADE',
    );
    await prisma.categoria.create({ data: { slug: "anillos", nombre: "Anillos", singular: "anillo", prefijoCodigo: "A" } });
    await prisma.admin.create({
      data: { email: "admin@prueba.co", nombre: "Prueba", hashContrasena: await argon2.hash("clave-segura-123") },
    });
    const r = await http().post("/auth/login").send({ email: "admin@prueba.co", contrasena: "clave-segura-123" });
    token = r.body.accessToken;
  });

  beforeEach(() => {
    enviados = [];
  });

  afterAll(async () => {
    await prisma.suscripcionAviso.deleteMany();
    await app.close();
  });

  it("solo el administrador puede ver y registrar dispositivos", async () => {
    await http().get("/admin/avisos").expect(401);
    await http().post("/admin/avisos/suscripciones").send(suscripcion(1)).expect(401);
  });

  it("da la clave pública y registra el celular una sola vez aunque se active dos veces", async () => {
    const estado = await http().get("/admin/avisos").set(auth()).expect(200);
    expect(estado.body.activos).toBe(true);
    expect(estado.body.clavePublica).toBe(process.env.VAPID_PUBLIC_KEY);

    const iphone = { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)" };
    const r = await http().post("/admin/avisos/suscripciones").set(auth()).set(iphone).send(suscripcion(1)).expect(201);
    expect(r.body.dispositivo).toBe("iPhone");
    await http().post("/admin/avisos/suscripciones").set(auth()).set(iphone).send(suscripcion(1)).expect(201);

    const despues = await http().get("/admin/avisos").set(auth()).expect(200);
    expect(despues.body.dispositivos).toHaveLength(1);
  });

  it("rechaza direcciones que no son https", async () => {
    await http()
      .post("/admin/avisos/suscripciones")
      .set(auth())
      .send({ ...suscripcion(9), endpoint: "http://localhost:4000/robar" })
      .expect(400);
  });

  it("cuando un cliente presiona «Lo quiero», llega un aviso con la pieza", async () => {
    const pieza = await http()
      .post("/admin/productos")
      .set(auth())
      .send({ nombre: "Anillo luna", categoria: "anillos", material: "Plata", precio: 85000 })
      .expect(201);

    await http().post("/reservas").set({ "X-Forwarded-For": "10.9.0.1" }).send({ codigo: pieza.body.codigo }).expect(201);
    await esperarEnvios(1);

    expect(enviados).toHaveLength(1);
    expect(enviados[0].destino.endpoint).toBe(suscripcion(1).endpoint);
    expect(enviados[0].contenido.titulo).toBe("Nueva reserva: Anillo luna");
    expect(enviados[0].contenido.cuerpo).toContain(pieza.body.codigo);
    expect(enviados[0].contenido.url).toBe("/admin/reservas");
  });

  it("un pedido del carrito manda un solo aviso con todas las piezas", async () => {
    const crear = (nombre: string) =>
      http().post("/admin/productos").set(auth()).send({ nombre, categoria: "anillos", material: "Plata", precio: 30000 }).expect(201);
    const a = (await crear("Anillo sol")).body.codigo as string;
    const b = (await crear("Anillo estrella")).body.codigo as string;


    await http().post("/reservas/pedido").set({ "X-Forwarded-For": "10.9.0.2" }).send({ codigos: [a, b] }).expect(201);
    await esperarEnvios(2);

    expect(enviados).toHaveLength(1);
    expect(enviados[0].contenido.cuerpo).toContain("Anillo sol, Anillo estrella");
    expect(enviados[0].contenido.cuerpo).toContain("Total $");
  });

  it("un aviso de prueba llega a todos los dispositivos y borra los que ya no existen", async () => {
    await http().post("/admin/avisos/suscripciones").set(auth()).send(suscripcion(2)).expect(201);
    muertos.add(suscripcion(2).endpoint);

    const r = await http().post("/admin/avisos/prueba").set(auth()).expect(200);
    expect(r.body).toEqual({ enviados: 1, dispositivos: 1 });
    expect(await prisma.suscripcionAviso.count()).toBe(1);
  });

  it("desactivar desde el celular deja de enviarle avisos", async () => {
    await http().post("/admin/avisos/suscripciones/quitar").set(auth()).send({ endpoint: suscripcion(1).endpoint }).expect(204);
    expect(await prisma.suscripcionAviso.count()).toBe(0);
  });
});
