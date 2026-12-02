import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as argon2 from "argon2";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { configurarApp } from "../src/configurar-app";
import { PrismaService } from "../src/prisma/prisma.service";

/** Combos, promociones y publicaciones que se arman desde el panel. */
describe("Combos, promos y publicaciones (integración)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;

  const http = () => request(app.getHttpServer());
  const admin = () => ({ Authorization: `Bearer ${token}` });

  async function crearPieza(nombre: string, precio: number) {
    const r = await http().post("/admin/productos").set(admin()).send({ nombre, categoria: "anillos", material: "Plata 925", precio }).expect(201);
    return r.body as { id: string; codigo: string };
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.$executeRawUnsafe(
      'TRUNCATE "publicacion","promocion","venta","reserva","imagen","producto","feria","categoria","admin" RESTART IDENTITY CASCADE',
    );
    await prisma.categoria.create({ data: { slug: "anillos", nombre: "Anillos", singular: "anillo", prefijoCodigo: "A" } });
    await prisma.admin.create({
      data: { email: "admin@prueba.co", nombre: "Prueba", hashContrasena: await argon2.hash("clave-segura-123") },
    });
    token = (await http().post("/auth/login").send({ email: "admin@prueba.co", contrasena: "clave-segura-123" })).body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it("solo el administrador puede crear combos y publicaciones", async () => {
    await http().post("/admin/promociones").send({ tipo: "PROMO", titulo: "Gratis" }).expect(401);
    await http().post("/admin/publicaciones").send({ titulo: "Hola", contenido: "Texto de prueba" }).expect(401);
  });

  it("un combo se ve en la tienda con su ahorro, y desaparece solo cuando una de sus piezas se vende", async () => {
    const a = await crearPieza("Anillo Luna", 40000);
    const b = await crearPieza("Anillo Sol", 35000);

    await http().post("/admin/promociones").set(admin()).send({ tipo: "COMBO", titulo: "Combo solo", piezas: [a.id] }).expect(400);

    const combo = await http()
      .post("/admin/promociones")
      .set(admin())
      .send({ tipo: "COMBO", titulo: "Combo Sol y Luna", precio: 65000, piezas: [a.id, b.id] })
      .expect(201);
    expect(combo.body.precioNormal).toBe(75000);

    let publicas = (await http().get("/promociones").expect(200)).body;
    expect(publicas).toHaveLength(1);
    expect(publicas[0].piezas.map((p: { codigo: string }) => p.codigo)).toEqual([a.codigo, b.codigo]);
    expect(publicas[0]).not.toHaveProperty("activa");

    await http().post(`/admin/productos/${a.id}/venta`).set(admin()).send({ canal: "WHATSAPP" }).expect(201);
    publicas = (await http().get("/promociones").expect(200)).body;
    expect(publicas).toHaveLength(0);

    // En el panel sigue, marcado como no vigente, para que la dueña sepa por qué no se ve.
    const todas = (await http().get("/admin/promociones").set(admin()).expect(200)).body;
    expect(todas[0].vigente).toBe(false);

    // No se puede armar un combo nuevo con una pieza vendida.
    const c = await crearPieza("Anillo Estrella", 30000);
    await http().post("/admin/promociones").set(admin()).send({ tipo: "COMBO", titulo: "Otro", piezas: [a.id, c.id] }).expect(400);
  });

  it("una promo pausada o vencida no se muestra; una sin piezas sí", async () => {
    await prisma.promocion.deleteMany();
    const promo = await http()
      .post("/admin/promociones")
      .set(admin())
      .send({ tipo: "PROMO", titulo: "10 % en aretes", descripcion: "Toda la semana" })
      .expect(201);
    await http().post("/admin/promociones").set(admin()).send({ tipo: "PROMO", titulo: "Vieja", venceEn: "2020-01-01" }).expect(201);
    expect((await http().get("/promociones")).body.map((p: { titulo: string }) => p.titulo)).toEqual(["10 % en aretes"]);

    await http().patch(`/admin/promociones/${promo.body.id}`).set(admin()).send({ activa: false }).expect(200);
    expect((await http().get("/promociones")).body).toHaveLength(0);

    await http().delete(`/admin/promociones/${promo.body.id}`).set(admin()).expect(204);
    expect((await http().get("/admin/promociones").set(admin())).body).toHaveLength(1);
  });

  it("rechaza fotos que no son de la carpeta de la tienda", async () => {
    await http()
      .post("/admin/promociones")
      .set(admin())
      .send({ tipo: "PROMO", titulo: "Con foto", imagenPublicId: "otra-cuenta/foto" })
      .expect(400);
    const ok = await http()
      .post("/admin/promociones")
      .set(admin())
      .send({ tipo: "PROMO", titulo: "Con foto", imagenPublicId: "auralight/promo-1" })
      .expect(201);
    expect(ok.body.imagen).toBe("https://res.cloudinary.com/demo-auralight/image/upload/auralight/promo-1");
  });

  it("una publicación empieza como borrador y al publicarla se ve por su enlace", async () => {
    const r = await http()
      .post("/admin/publicaciones")
      .set(admin())
      .send({ titulo: "Llegó la colección de diciembre", contenido: "Piezas doradas para las fiestas.\n\nCada una es única." })
      .expect(201);
    expect(r.body.slug).toBe("llego-la-coleccion-de-diciembre");
    await http().get("/publicaciones/llego-la-coleccion-de-diciembre").expect(404);
    expect((await http().get("/publicaciones")).body).toHaveLength(0);

    await http().patch(`/admin/publicaciones/${r.body.id}`).set(admin()).send({ publicada: true }).expect(200);
    const lista = (await http().get("/publicaciones").expect(200)).body;
    expect(lista).toHaveLength(1);
    expect(lista[0].resumen).toBe("Piezas doradas para las fiestas. Cada una es única.");
    expect(lista[0]).not.toHaveProperty("contenido");
    const detalle = (await http().get("/publicaciones/llego-la-coleccion-de-diciembre").expect(200)).body;
    expect(detalle.contenido).toContain("Cada una es única.");

    // Mismo título: el enlace no choca con el anterior.
    const otra = await http()
      .post("/admin/publicaciones")
      .set(admin())
      .send({ titulo: "Llegó la colección de diciembre", contenido: "Segunda parte del anuncio.", publicada: true })
      .expect(201);
    expect(otra.body.slug).toBe("llego-la-coleccion-de-diciembre-2");

    // Cambiar el título no cambia el enlace ya compartido.
    await http().patch(`/admin/publicaciones/${r.body.id}`).set(admin()).send({ titulo: "Diciembre dorado" }).expect(200);
    expect((await http().get("/publicaciones/llego-la-coleccion-de-diciembre").expect(200)).body.titulo).toBe("Diciembre dorado");

    await http().delete(`/admin/publicaciones/${r.body.id}`).set(admin()).expect(204);
    await http().get("/publicaciones/llego-la-coleccion-de-diciembre").expect(404);
  });
});
