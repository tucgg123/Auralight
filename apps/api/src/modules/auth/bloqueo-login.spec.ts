import { BLOQUEO_MS, BloqueoLogin, MAX_FALLOS, VENTANA_MS } from "./bloqueo-login";

describe("BloqueoLogin", () => {
  let t = 0;
  const reloj = () => t;
  beforeEach(() => (t = 1_000_000));

  it("bloquea el correo después de varios fallos seguidos", () => {
    const b = new BloqueoLogin(reloj);
    for (let i = 0; i < MAX_FALLOS - 1; i++) b.registrarFallo("a@a.co");
    expect(b.esperaRestante("a@a.co")).toBe(0);
    b.registrarFallo("a@a.co");
    expect(b.esperaRestante("a@a.co")).toBe(BLOQUEO_MS);
    expect(b.esperaRestante("otro@a.co")).toBe(0);
  });

  it("se desbloquea solo cuando pasa el tiempo", () => {
    const b = new BloqueoLogin(reloj);
    for (let i = 0; i < MAX_FALLOS; i++) b.registrarFallo("a@a.co");
    t += BLOQUEO_MS + 1;
    expect(b.esperaRestante("a@a.co")).toBe(0);
  });

  it("los fallos viejos no cuentan y un acierto reinicia el conteo", () => {
    const b = new BloqueoLogin(reloj);
    for (let i = 0; i < MAX_FALLOS - 1; i++) b.registrarFallo("a@a.co");
    t += VENTANA_MS + 1;
    b.registrarFallo("a@a.co");
    expect(b.esperaRestante("a@a.co")).toBe(0);

    for (let i = 0; i < MAX_FALLOS - 2; i++) b.registrarFallo("a@a.co");
    b.registrarExito("a@a.co");
    b.registrarFallo("a@a.co");
    expect(b.esperaRestante("a@a.co")).toBe(0);
  });
});
