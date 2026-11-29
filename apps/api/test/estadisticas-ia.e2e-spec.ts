import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as argon2 from "argon2";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { configurarApp } from "../src/configurar-app";
import { PrismaService } from "../src/prisma/prisma.service";

const ADMIN = { email: "stats@prueba.co", contrasena: "clave-segura-123" };

describe("Estadísticas e IA (integración)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  const http = () => request(app.getHttpServer());
  const auth = () => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    delete process.env.GEMINI_API_KEY;
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.$executeRawUnsafe(
      'TRUNCATE "venta","reserva","imagen","producto","feria","categoria","admin" RESTART IDENTITY CASCADE',
    );
    await prisma.admin.create({
      data: { email: ADMIN.email, nombre: "Prueba", hashContrasena: await argon2.hash(ADMIN.contrasena) },
    });
    const cat = await prisma.categoria.create({
      data: { slug: "anillos", nombre: "Anillos", singular: "anillo", prefijoCodigo: "A" },
    });
    const feria = await prisma.feria.create({ data: { nombre: "Feria del Parque", lugar: "Bogotá", fecha: new Date() } });
    const crear = (codigo: string, precio: number, estado: "DISPONIBLE" | "VENDIDA") =>
      prisma.producto.create({ data: { codigo, nombre: codigo, material: "Acero", precio, estado, categoriaId: cat.id } });

    await crear("A-001", 30_000, "DISPONIBLE");
    // Reserva vencida (cuenta como disponible) y reserva vigente.
    const vencida = await crear("A-004", 10_000, "DISPONIBLE");
    const vigente = await crear("A-005", 20_000, "DISPONIBLE");
    await prisma.producto.update({ where: { id: vencida.id }, data: { estado: "RESERVADA", reservadoHasta: new Date(Date.now() - 60_000) } });
    await prisma.producto.update({ where: { id: vigente.id }, data: { estado: "RESERVADA", reservadoHasta: new Date(Date.now() + 600_000) } });
    const v1 = await crear("A-002", 40_000, "VENDIDA");
    const v2 = await crear("A-003", 50_000, "VENDIDA");
    await prisma.venta.create({ data: { productoId: v1.id, precioFinal: 35_000, canal: "FERIA", feriaId: feria.id } });
    await prisma.venta.create({ data: { productoId: v2.id, precioFinal: 50_000, canal: "INSTAGRAM" } });

    token = (await http().post("/auth/login").send(ADMIN).expect(200)).body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it("las estadísticas requieren sesión", async () => {
    await http().get("/admin/estadisticas").expect(401);
  });

  it("resume las ventas del mes, por canal y por feria, y el inventario", async () => {
    const r = await http().get("/admin/estadisticas?periodo=mes").set(auth()).expect(200);
    expect(r.body.resumen).toMatchObject({ ingresos: 85_000, piezas: 2, ticketPromedio: 42_500, descuentos: 5_000 });
    expect(r.body.porCanal.map((c: { canal: string }) => c.canal)).toEqual(["INSTAGRAM", "FERIA"]);
    expect(r.body.porFeria[0]).toMatchObject({ nombre: "Feria del Parque", ingresos: 35_000 });
    // Una reserva vencida vuelve a contar como disponible.
    expect(r.body.inventario).toEqual({ disponibles: 2, valorDisponible: 40_000, reservadas: 1, ocultas: 0 });
    expect(r.body.porMes).toHaveLength(12);
  });

  it("rechaza un periodo desconocido", async () => {
    await http().get("/admin/estadisticas?periodo=siglo").set(auth()).expect(400);
  });

  it("sin GEMINI_API_KEY la IA aparece inactiva y no se puede pedir sugerencia", async () => {
    expect((await http().get("/admin/ia/estado").set(auth()).expect(200)).body).toEqual({ activa: false });
    const r = await http().post("/admin/ia/sugerencia").set(auth()).send({ publicId: "auralight/foto" });
    expect(r.status).toBe(503);
    expect(r.body.mensaje).toMatch(/GEMINI_API_KEY/);
  });
});
