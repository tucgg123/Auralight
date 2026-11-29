import { mensajeReserva, nombreDispositivo } from "./mensaje";

const anillo = { codigo: "A-042", nombre: "Anillo luna", precio: 85000 };
const collar = { codigo: "C-007", nombre: "Collar sol", precio: 120000 };
const aretes = { codigo: "R-003", nombre: "Aretes gota", precio: 45000 };
const pulsera = { codigo: "P-011", nombre: "Pulsera trenza", precio: 60000 };

describe("mensajeReserva", () => {
  it("una pieza: nombre, código, precio y minutos", () => {
    const m = mensajeReserva([anillo], 30);
    expect(m.titulo).toBe("Nueva reserva: Anillo luna");
    expect(m.cuerpo).toBe("A-042 · $ 85.000 · apartada 30 min");
    expect(m.url).toBe("/admin/reservas");
  });

  it("pedido del carrito: un solo aviso con todas las piezas y el total", () => {
    const m = mensajeReserva([anillo, collar, aretes], 30);
    expect(m.titulo).toBe("Nuevo pedido: 3 piezas apartadas");
    expect(m.cuerpo).toBe("Anillo luna, Collar sol, Aretes gota · Total $ 250.000 · apartadas 30 min");
  });

  it("muchas piezas: resume los nombres para que quepa en la pantalla", () => {
    const m = mensajeReserva([anillo, collar, aretes, pulsera]);
    expect(m.cuerpo).toBe("Anillo luna, Collar sol y 2 más · Total $ 310.000");
  });

  it("cada reserva tiene su propia etiqueta, así no se reemplazan entre ellas", () => {
    expect(mensajeReserva([anillo]).etiqueta).not.toBe(mensajeReserva([collar]).etiqueta);
  });
});

describe("nombreDispositivo", () => {
  it("reconoce iPhone, Android y computadores", () => {
    expect(nombreDispositivo("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)")).toBe("iPhone");
    expect(nombreDispositivo("Mozilla/5.0 (Linux; Android 14; Pixel 8)")).toBe("Celular Android");
    expect(nombreDispositivo("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("Computador Windows");
    expect(nombreDispositivo(undefined)).toBe("Dispositivo");
  });
});
