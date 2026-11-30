import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as argon2 from "argon2";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { configurarApp } from "../src/configurar-app";
import { PrismaService } from "../src/prisma/prisma.service";

/**
 * Fase 2: reservas temporales («Lo quiero»), su vencimiento y su gestión desde el panel.
 * Cada petición pública lleva su propia IP (X-Forwarded-For), como si fueran personas distintas.
 */
describe("Reservas (integración)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let ipSiguiente = 1;

  const http = () => request(app.getHttpServer());
  const auth = () => ({ Authorization: `Bearer ${token}` });
  const otraPersona = () => ({ "X-Forwarded-For": `10.0.${Math.floor(ipSiguiente / 250)}.${ipSiguiente++ % 250}` });
  const reservar = (codigo: string, cabeceras = otraPersona()) => http().post("/reservas").set(cabeceras).send({ codigo });
  const cron = (secreto = process.env.CRON_SECRET) =>
    http().post("/internal/reservas/liberar").set({ Authorization: `Bearer ${secreto}` });

  async function crearPieza(nombre = "Anillo de prueba", precio = 20000) {
    const r = await http()
      .post("/admin/productos")
      .set(auth())
      .send({ nombre, categoria: "anillos", material: "Plata", precio })
      .expect(201);
    return r.body as { id: string; codigo: string };
  }

  /** Simula que pasó el tiempo de la reserva vigente de la pieza. */
  async function vencer(productoId: string) {
    const pasado = new Date(Date.now() - 60_000);
    await prisma.producto.update({ where: { id: productoId }, data: { reservadoHasta: pasado } });
    await prisma.reserva.updateMany({ where: { productoId, estado: "ACTIVA" }, data: { expiraEn: pasado } });
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.$executeRawUnsafe(
      'TRUNCATE "venta","reserva","imagen","producto","feria","categoria","admin" RESTART IDENTITY CASCADE',
    );
    await prisma.categoria.create({
      data: { slug: "anillos", nombre: "Anillos", singular: "anillo", prefijoCodigo: "A" },
    });
    await prisma.admin.create({
      data: { email: "admin@prueba.co", nombre: "Prueba", hashContrasena: await argon2.hash("clave-segura-123") },
    });
    const r = await http().post("/auth/login").send({ email: "admin@prueba.co", contrasena: "clave-segura-123" });
    token = r.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  describe("concurrencia", () => {
    it("si 20 personas presionan «Lo quiero» a la vez, solo una aparta la pieza", async () => {
      const pieza = await crearPieza();
      const respuestas = await Promise.all(Array.from({ length: 20 }, () => reservar(pieza.codigo)));

      const ganadoras = respuestas.filter((r) => r.status === 201);
      const perdedoras = respuestas.filter((r) => r.status === 409);
      expect(ganadoras).toHaveLength(1);
      expect(perdedoras).toHaveLength(19);
      expect(perdedoras[0].body.mensaje).toBe("Esta pieza acaba de ser reservada.");

      expect(await prisma.reserva.count({ where: { productoId: pieza.id } })).toBe(1);
      const p = await prisma.producto.findUniqueOrThrow({ where: { id: pieza.id } });
      expect(p.estado).toBe("RESERVADA");
      expect(p.reservadoHasta?.toISOString()).toBe(ganadoras[0].body.expiraEn);
    });

    it("cuando la reserva vence, de nuevo solo una de varias personas simultáneas la consigue", async () => {
      const pieza = await crearPieza();
      await reservar(pieza.codigo).expect(201);
      await vencer(pieza.id);

      const respuestas = await Promise.all(Array.from({ length: 10 }, () => reservar(pieza.codigo)));
      expect(respuestas.filter((r) => r.status === 201)).toHaveLength(1);
      expect(await prisma.reserva.count({ where: { productoId: pieza.id, estado: "ACTIVA" } })).toBe(1);
      expect(await prisma.reserva.count({ where: { productoId: pieza.id, estado: "VENCIDA" } })).toBe(1);
    });

    it("si se registra la venta mientras alguien reserva, la pieza nunca queda vendida y reservada", async () => {
      const pieza = await crearPieza();
      const [venta, ...reservas] = await Promise.all([
        http().post(`/admin/productos/${pieza.id}/venta`).set(auth()).send({ canal: "FERIA" }),
        ...Array.from({ length: 5 }, () => reservar(pieza.codigo)),
      ]);
      expect(venta.status).toBe(201);
      const p = await prisma.producto.findUniqueOrThrow({ where: { id: pieza.id } });
      expect(p.estado).toBe("VENDIDA");
      expect(p.reservadoHasta).toBeNull();
      // Las reservas que alcanzaron a entrar antes de la venta quedan convertidas, ninguna activa.
      expect(await prisma.reserva.count({ where: { productoId: pieza.id, estado: { in: ["ACTIVA", "CONFIRMADA"] } } })).toBe(0);
      expect(reservas.every((r) => r.status === 201 || r.status === 409)).toBe(true);
    });
  });

  describe("reglas de la reserva", () => {
    it("aparta la pieza 30 minutos y el sitio la muestra reservada", async () => {
      const pieza = await crearPieza();
      const antes = Date.now();
      const r = await reservar(pieza.codigo.toLowerCase()).expect(201);
      expect(r.body.minutos).toBe(30);
      const minutos = (Date.parse(r.body.expiraEn) - antes) / 60_000;
      expect(minutos).toBeGreaterThan(29.9);
      expect(minutos).toBeLessThan(30.1);

      const publica = await http().get(`/productos/${pieza.codigo}`).expect(200);
      expect(publica.body.estado).toBe("RESERVADA");
      expect(publica.body.reservadaHasta).toBe(r.body.expiraEn);
    });

    it("vencimiento perezoso: si pasó el tiempo, el sitio la muestra disponible aunque el cron no haya pasado", async () => {
      const pieza = await crearPieza("Anillo perezoso");
      await reservar(pieza.codigo).expect(201);
      await vencer(pieza.id);

      expect((await prisma.producto.findUniqueOrThrow({ where: { id: pieza.id } })).estado).toBe("RESERVADA");
      const publica = await http().get(`/productos/${pieza.codigo}`).expect(200);
      expect(publica.body.estado).toBe("DISPONIBLE");
      expect(publica.body.reservadaHasta).toBeNull();

      const catalogo = await http().get("/productos").expect(200);
      expect(catalogo.body.find((p: { codigo: string }) => p.codigo === pieza.codigo).estado).toBe("DISPONIBLE");

      // En el panel, el filtro «Disponible» la incluye y el de «Reservada» no.
      const disp = await http().get("/admin/productos?estado=DISPONIBLE").set(auth()).expect(200);
      const res = await http().get("/admin/productos?estado=RESERVADA").set(auth()).expect(200);
      expect(disp.body.some((p: { id: string }) => p.id === pieza.id)).toBe(true);
      expect(res.body.some((p: { id: string }) => p.id === pieza.id)).toBe(false);
    });

    it("no deja reservar piezas vendidas, ocultas o que no existen", async () => {
      const vendida = await crearPieza();
      await http().post(`/admin/productos/${vendida.id}/venta`).set(auth()).send({ canal: "WHATSAPP" }).expect(201);
      expect((await reservar(vendida.codigo)).body.mensaje).toBe("Esta pieza ya se vendió.");

      const oculta = await crearPieza();
      await http().patch(`/admin/productos/${oculta.id}/estado`).set(auth()).send({ estado: "OCULTA" }).expect(200);
      await reservar(oculta.codigo).expect(404);
      await reservar("Z-999").expect(404);
      await reservar("no es un código").expect(400);
    });

    it("una misma persona no puede apartar más de 6 piezas a la vez", async () => {
      const yo = otraPersona();
      for (let i = 0; i < 6; i++) await reservar((await crearPieza()).codigo, yo).expect(201);
      const r = await reservar((await crearPieza()).codigo, yo);
      expect(r.status).toBe(429);
      expect(r.body.mensaje).toMatch(/6 piezas apartadas/);
      // Otra persona sí puede.
      await reservar((await crearPieza()).codigo).expect(201);
    });

    it("ocultar una pieza cancela su reserva", async () => {
      const pieza = await crearPieza();
      await reservar(pieza.codigo).expect(201);
      await http().patch(`/admin/productos/${pieza.id}/estado`).set(auth()).send({ estado: "OCULTA" }).expect(200);
      expect((await prisma.reserva.findFirstOrThrow({ where: { productoId: pieza.id } })).estado).toBe("CANCELADA");
    });

    it("vender una pieza reservada convierte la reserva", async () => {
      const pieza = await crearPieza();
      await reservar(pieza.codigo).expect(201);
      await http().post(`/admin/productos/${pieza.id}/venta`).set(auth()).send({ canal: "WEB" }).expect(201);
      expect((await prisma.reserva.findFirstOrThrow({ where: { productoId: pieza.id } })).estado).toBe("CONVERTIDA");
    });
  });

  describe("pedido del carrito", () => {
    const pedir = (codigos: string[], cabeceras = otraPersona()) =>
      http().post("/reservas/pedido").set(cabeceras).send({ codigos });

    it("aparta todas las piezas del carrito de una vez", async () => {
      const a = await crearPieza("Anillo uno", 15000);
      const b = await crearPieza("Anillo dos", 25000);
      const r = await pedir([a.codigo, b.codigo.toLowerCase()]).expect(201);
      expect(r.body.minutos).toBe(30);
      expect(r.body.noDisponibles).toEqual([]);
      expect(r.body.apartadas).toMatchObject([
        { codigo: a.codigo, nombre: "Anillo uno", precio: 15000 },
        { codigo: b.codigo, nombre: "Anillo dos", precio: 25000 },
      ]);
      for (const p of [a, b]) {
        expect((await prisma.producto.findUniqueOrThrow({ where: { id: p.id } })).estado).toBe("RESERVADA");
      }
      expect(await prisma.reserva.count({ where: { productoId: { in: [a.id, b.id] }, estado: "ACTIVA" } })).toBe(2);
    });

    it("si una pieza ya no está, aparta las demás y dice cuál falló", async () => {
      const libre = await crearPieza();
      const ocupada = await crearPieza();
      const vendida = await crearPieza();
      await reservar(ocupada.codigo).expect(201);
      await http().post(`/admin/productos/${vendida.id}/venta`).set(auth()).send({ canal: "FERIA" }).expect(201);

      const r = await pedir([libre.codigo, ocupada.codigo, vendida.codigo, "Z-999"]).expect(201);
      expect(r.body.apartadas.map((p: { codigo: string }) => p.codigo)).toEqual([libre.codigo]);
      expect(r.body.noDisponibles).toEqual([
        { codigo: ocupada.codigo, motivo: "reservada" },
        { codigo: vendida.codigo, motivo: "vendida" },
        { codigo: "Z-999", motivo: "no-existe" },
      ]);
    });

    it("las piezas que la misma persona ya había apartado cuentan como suyas", async () => {
      const yo = otraPersona();
      const a = await crearPieza();
      const b = await crearPieza();
      await reservar(a.codigo, yo).expect(201);
      const r = await pedir([a.codigo, b.codigo], yo).expect(201);
      expect(r.body.apartadas).toHaveLength(2);
      expect(r.body.noDisponibles).toEqual([]);
      expect(await prisma.reserva.count({ where: { productoId: a.id } })).toBe(1);
    });

    it("dos carritos con la misma pieza: solo uno se la lleva", async () => {
      const comun = await crearPieza();
      const respuestas = await Promise.all(Array.from({ length: 8 }, () => pedir([comun.codigo])));
      const conPieza = respuestas.filter((r) => r.body.apartadas?.length === 1);
      expect(conPieza).toHaveLength(1);
      expect(await prisma.reserva.count({ where: { productoId: comun.id, estado: "ACTIVA" } })).toBe(1);
    });

    it("respeta el máximo por persona y valida la lista", async () => {
      const yo = otraPersona();
      await reservar((await crearPieza()).codigo, yo).expect(201);
      const seis = await Promise.all(Array.from({ length: 6 }, () => crearPieza()));
      const r = await pedir(seis.map((p) => p.codigo), yo);
      expect(r.status).toBe(429);
      expect(r.body.mensaje).toMatch(/hasta 6 piezas/);
      // No apartó ninguna a medias.
      expect(await prisma.reserva.count({ where: { productoId: { in: seis.map((p) => p.id) } } })).toBe(0);

      await pedir([]).expect(400);
      await pedir(["A-1", "A-2", "A-3", "A-4", "A-5", "A-6", "A-7"]).expect(400);
      await pedir(["no es un código"]).expect(400);
    });
  });

  describe("panel de reservas", () => {
    let pieza: { id: string; codigo: string };
    let reservaId: string;

    beforeAll(async () => {
      pieza = await crearPieza("Anillo del panel");
      reservaId = (await reservar(pieza.codigo).expect(201)).body.id;
    });

    it("lista las reservas vigentes con su pieza, y el detalle de la pieza muestra la reserva", async () => {
      const r = await http().get("/admin/reservas").set(auth()).expect(200);
      const mia = r.body.vigentes.find((x: { id: string }) => x.id === reservaId);
      expect(mia).toMatchObject({ estado: "ACTIVA", producto: { codigo: pieza.codigo, nombre: "Anillo del panel" } });

      const detalle = await http().get(`/admin/productos/${pieza.id}`).set(auth()).expect(200);
      expect(detalle.body.reserva).toMatchObject({ id: reservaId, estado: "ACTIVA" });
    });

    it("extender suma minutos al vencimiento", async () => {
      const antes = (await prisma.reserva.findUniqueOrThrow({ where: { id: reservaId } })).expiraEn;
      const r = await http().patch(`/admin/reservas/${reservaId}`).set(auth()).send({ accion: "extender", minutos: 120 }).expect(200);
      expect(Date.parse(r.body.expiraEn) - antes.getTime()).toBe(120 * 60_000);
      const p = await prisma.producto.findUniqueOrThrow({ where: { id: pieza.id } });
      expect(p.reservadoHasta?.toISOString()).toBe(r.body.expiraEn);
    });

    it("confirmar la deja apartada sin vencimiento: ni el tiempo ni el cron la liberan", async () => {
      const r = await http().patch(`/admin/reservas/${reservaId}`).set(auth()).send({ accion: "confirmar" }).expect(200);
      expect(r.body).toMatchObject({ estado: "CONFIRMADA", expiraEn: null });

      await prisma.reserva.update({ where: { id: reservaId }, data: { expiraEn: new Date(Date.now() - 60_000) } });
      await cron().expect(200);
      expect((await http().get(`/productos/${pieza.codigo}`)).body.estado).toBe("RESERVADA");
      await reservar(pieza.codigo).expect(409);
      await http().patch(`/admin/reservas/${reservaId}`).set(auth()).send({ accion: "extender" }).expect(409);
    });

    it("liberar la devuelve al catálogo y ya no se puede volver a liberar", async () => {
      await http().patch(`/admin/reservas/${reservaId}`).set(auth()).send({ accion: "liberar" }).expect(200);
      expect((await http().get(`/productos/${pieza.codigo}`)).body.estado).toBe("DISPONIBLE");
      const r = await http().patch(`/admin/reservas/${reservaId}`).set(auth()).send({ accion: "liberar" });
      expect(r.status).toBe(409);
      const lista = await http().get("/admin/reservas").set(auth()).expect(200);
      expect(lista.body.recientes.find((x: { id: string }) => x.id === reservaId).estado).toBe("CANCELADA");
    });

    it("se puede confirmar una reserva vencida si nadie más apartó la pieza", async () => {
      const otra = await crearPieza();
      const id = (await reservar(otra.codigo).expect(201)).body.id;
      await vencer(otra.id);
      await http().patch(`/admin/reservas/${id}`).set(auth()).send({ accion: "confirmar" }).expect(200);
      expect((await http().get(`/productos/${otra.codigo}`)).body.estado).toBe("RESERVADA");
    });

    it("valida la acción", async () => {
      await http().patch(`/admin/reservas/${reservaId}`).set(auth()).send({ accion: "borrar" }).expect(400);
      await http().patch(`/admin/reservas/${reservaId}`).send({ accion: "liberar" }).expect(401);
    });
  });

  describe("cron de limpieza", () => {
    it("exige el secreto", async () => {
      await http().post("/internal/reservas/liberar").expect(401);
      await cron("secreto-equivocado-0123456").expect(401);
    });

    it("libera las reservas vencidas y es idempotente", async () => {
      const pieza = await crearPieza();
      await reservar(pieza.codigo).expect(201);
      await vencer(pieza.id);

      const primera = await cron().expect(200);
      expect(primera.body.piezasLiberadas).toBeGreaterThanOrEqual(1);
      expect(primera.body.reservasVencidas).toBeGreaterThanOrEqual(1);
      const p = await prisma.producto.findUniqueOrThrow({ where: { id: pieza.id } });
      expect(p).toMatchObject({ estado: "DISPONIBLE", reservadoHasta: null });
      expect((await prisma.reserva.findFirstOrThrow({ where: { productoId: pieza.id } })).estado).toBe("VENCIDA");

      const segunda = await cron().expect(200);
      expect(segunda.body).toEqual({ piezasLiberadas: 0, reservasVencidas: 0 });
    });

    it("no toca las reservas que siguen vigentes", async () => {
      const pieza = await crearPieza();
      await reservar(pieza.codigo).expect(201);
      await cron().expect(200);
      expect((await prisma.producto.findUniqueOrThrow({ where: { id: pieza.id } })).estado).toBe("RESERVADA");
    });
  });

  describe("el cliente vuelve a su reserva (llave del navegador)", () => {
    const mias = (llave: string) => http().post("/reservas/mias").set(otraPersona()).send({ llave });
    const cancelar = (id: string, llave: string) => http().post("/reservas/cancelar").set(otraPersona()).send({ id, llave });

    it("apartar entrega una llave; volver a apartar con ella devuelve la misma reserva, aunque cambie la conexión", async () => {
      const pieza = await crearPieza();
      const primera = await reservar(pieza.codigo).expect(201);
      expect(primera.body.llave).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(primera.body.yaEraTuya).toBe(false);

      // Otro celular/otra red, sin llave: está ocupada.
      await reservar(pieza.codigo).expect(409);
      // El mismo navegador (otra IP, como al pasar de wifi a datos): es suya, mismo id y misma hora.
      const otraVez = await http().post("/reservas").set(otraPersona()).send({ codigo: pieza.codigo, llave: primera.body.llave }).expect(201);
      expect(otraVez.body).toMatchObject({ id: primera.body.id, expiraEn: primera.body.expiraEn, yaEraTuya: true, llave: primera.body.llave });
      expect(await prisma.reserva.count({ where: { productoId: pieza.id } })).toBe(1);
    });

    it("una llave que no es la suya no sirve para quedarse con la pieza", async () => {
      const pieza = await crearPieza();
      await reservar(pieza.codigo).expect(201);
      const ajena = (await reservar((await crearPieza()).codigo).expect(201)).body.llave;
      await http().post("/reservas").set(otraPersona()).send({ codigo: pieza.codigo, llave: ajena }).expect(409);
      await http().post("/reservas").set(otraPersona()).send({ codigo: pieza.codigo, llave: "corta" }).expect(400);
    });

    it("lista las reservas de la llave, con su pieza, y no las de otras personas", async () => {
      const a = await crearPieza("Anillo Luna", 25000);
      const b = await crearPieza("Anillo Sol", 30000);
      const r = await reservar(a.codigo).expect(201);
      const llave = r.body.llave as string;
      await http().post("/reservas").set(otraPersona()).send({ codigo: b.codigo, llave }).expect(201);
      await reservar((await crearPieza()).codigo).expect(201); // de otra persona

      const lista = await mias(llave).expect(200);
      expect(lista.body.minutos).toBe(30);
      expect(lista.body.reservas).toEqual([
        expect.objectContaining({ codigo: a.codigo, nombre: "Anillo Luna", precio: 25000, estado: "ACTIVA", categoria: { singular: "anillo", articulo: "el" } }),
        expect.objectContaining({ codigo: b.codigo, nombre: "Anillo Sol", estado: "ACTIVA" }),
      ]);

      // Vencida: ya no aparece. Confirmada por el panel: aparece, sin hora de vencimiento.
      await vencer(a.id);
      const idB = lista.body.reservas[1].id as string;
      await http().patch(`/admin/reservas/${idB}`).set(auth()).send({ accion: "confirmar" }).expect(200);
      const despues = await mias(llave).expect(200);
      expect(despues.body.reservas).toEqual([expect.objectContaining({ codigo: b.codigo, estado: "CONFIRMADA", expiraEn: null })]);

      await mias("no-es-una-llave").expect(400);
      expect((await mias("x".repeat(43)).expect(200)).body.reservas).toEqual([]);
    });

    it("el cliente puede cancelar su reserva: la pieza vuelve al catálogo y cancelar dos veces no falla", async () => {
      const pieza = await crearPieza();
      const r = await reservar(pieza.codigo).expect(201);
      const { id, llave } = r.body as { id: string; llave: string };

      // Con otra llave no se puede, y no revela si la reserva existe.
      const ajena = (await reservar((await crearPieza()).codigo).expect(201)).body.llave;
      await cancelar(id, ajena).expect(404);

      expect((await cancelar(id, llave).expect(200)).body).toEqual({ cancelada: true, estado: "CANCELADA" });
      const p = await prisma.producto.findUniqueOrThrow({ where: { id: pieza.id } });
      expect(p).toMatchObject({ estado: "DISPONIBLE", reservadoHasta: null });
      expect((await cancelar(id, llave).expect(200)).body).toEqual({ cancelada: false, estado: "CANCELADA" });

      // Ya libre, cualquiera puede apartarla.
      await reservar(pieza.codigo).expect(201);
    });

    it("cancelar una reserva vieja nunca suelta la pieza que otra persona apartó después", async () => {
      const pieza = await crearPieza();
      const vieja = (await reservar(pieza.codigo).expect(201)).body as { id: string; llave: string };
      await vencer(pieza.id);
      await reservar(pieza.codigo).expect(201); // otra persona la aparta al vencer

      expect((await cancelar(vieja.id, vieja.llave).expect(200)).body.cancelada).toBe(false);
      expect((await prisma.producto.findUniqueOrThrow({ where: { id: pieza.id } })).estado).toBe("RESERVADA");
    });

    it("una reserva confirmada no la cancela el cliente desde la tienda", async () => {
      const pieza = await crearPieza();
      const r = (await reservar(pieza.codigo).expect(201)).body as { id: string; llave: string };
      await http().patch(`/admin/reservas/${r.id}`).set(auth()).send({ accion: "confirmar" }).expect(200);
      const res = await cancelar(r.id, r.llave).expect(409);
      expect(res.body.mensaje).toMatch(/confirmada/);
    });

    it("el carrito usa la misma llave: lo que ya apartó con «Lo quiero» cuenta como suyo", async () => {
      const a = await crearPieza();
      const b = await crearPieza();
      const r = (await reservar(a.codigo).expect(201)).body as { id: string; llave: string };
      const pedido = await http()
        .post("/reservas/pedido")
        .set(otraPersona())
        .send({ codigos: [a.codigo, b.codigo], llave: r.llave })
        .expect(201);
      expect(pedido.body.llave).toBe(r.llave);
      expect(pedido.body.noDisponibles).toEqual([]);
      expect(pedido.body.apartadas.map((x: { codigo: string }) => x.codigo)).toEqual([a.codigo, b.codigo]);
      expect(pedido.body.apartadas[0].id).toBe(r.id);
      expect((await mias(r.llave).expect(200)).body.reservas).toHaveLength(2);
    });
  });

  describe("ventas por canal y feria", () => {
    it("filtra por canal y feria, y resume los totales", async () => {
      await prisma.venta.deleteMany();
      const feria = (
        await http().post("/admin/ferias").set(auth()).send({ nombre: "Feria Navideña", lugar: "Plaza", fecha: "2026-12-12" }).expect(201)
      ).body;
      const a = await crearPieza("Pieza A", 20000);
      const b = await crearPieza("Pieza B", 30000);
      const c = await crearPieza("Pieza C", 40000);
      await http().post(`/admin/productos/${a.id}/venta`).set(auth()).send({ canal: "FERIA", feriaId: feria.id }).expect(201);
      await http().post(`/admin/productos/${b.id}/venta`).set(auth()).send({ canal: "FERIA", feriaId: feria.id, precioFinal: 25000 }).expect(201);
      await http().post(`/admin/productos/${c.id}/venta`).set(auth()).send({ canal: "INSTAGRAM" }).expect(201);

      const deFeria = await http().get(`/admin/ventas?feriaId=${feria.id}`).set(auth()).expect(200);
      expect(deFeria.body).toHaveLength(2);
      const insta = await http().get("/admin/ventas?canal=INSTAGRAM").set(auth()).expect(200);
      expect(insta.body.map((v: { producto: { id: string } }) => v.producto.id)).toEqual([c.id]);

      const resumen = await http().get("/admin/ventas/resumen").set(auth()).expect(200);
      expect(resumen.body).toEqual({
        cantidad: 3,
        total: 85000,
        porCanal: [
          { canal: "FERIA", cantidad: 2, total: 45000 },
          { canal: "INSTAGRAM", cantidad: 1, total: 40000 },
        ],
      });

      const hoy = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
      expect((await http().get(`/admin/ventas?desde=${hoy}&hasta=${hoy}`).set(auth())).body).toHaveLength(3);
      expect((await http().get("/admin/ventas?hasta=2020-01-01").set(auth())).body).toHaveLength(0);
      await http().get("/admin/ventas?canal=TIKTOK").set(auth()).expect(400);

      const ferias = await http().get("/admin/ferias").set(auth()).expect(200);
      expect(ferias.body.find((f: { id: string }) => f.id === feria.id)).toMatchObject({ totalVendido: 45000, _count: { ventas: 2 } });
    });
  });
});
