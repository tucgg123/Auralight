/**
 * Bloqueo por correo tras varios intentos fallidos.
 *
 * El límite por IP del controlador no basta: el login llega desde el servidor de Vercel, que usa
 * muchas IPs distintas, así que alguien podría probar contraseñas desde el formulario del panel
 * sin toparse con el límite. Este bloqueo cuenta los fallos por correo, venga de donde venga.
 * Vive en memoria (la API corre en una sola instancia); si la API se reinicia, el conteo vuelve a cero.
 */
export const MAX_FALLOS = 8;
export const VENTANA_MS = 15 * 60_000;
export const BLOQUEO_MS = 15 * 60_000;
/** Tope de correos distintos guardados, para que nadie llene la memoria con correos inventados. */
const MAX_CORREOS = 5_000;

interface Registro {
  fallos: number;
  desde: number;
  bloqueadoHasta: number;
}

export class BloqueoLogin {
  private readonly registros = new Map<string, Registro>();

  constructor(private readonly ahora: () => number = Date.now) {}

  /** Milisegundos que faltan para poder intentar de nuevo (0 si no está bloqueado). */
  esperaRestante(correo: string) {
    const r = this.registros.get(correo);
    if (!r) return 0;
    return Math.max(0, r.bloqueadoHasta - this.ahora());
  }

  registrarFallo(correo: string) {
    const t = this.ahora();
    let r = this.registros.get(correo);
    if (!r || t - r.desde > VENTANA_MS) {
      r = { fallos: 0, desde: t, bloqueadoHasta: 0 };
      this.registros.delete(correo);
      this.registros.set(correo, r);
    }
    r.fallos += 1;
    if (r.fallos >= MAX_FALLOS) r.bloqueadoHasta = t + BLOQUEO_MS;
    this.recortar(t);
  }

  registrarExito(correo: string) {
    this.registros.delete(correo);
  }

  private recortar(t: number) {
    if (this.registros.size <= MAX_CORREOS) return;
    for (const [correo, r] of this.registros) {
      if (t - r.desde > VENTANA_MS && r.bloqueadoHasta < t) this.registros.delete(correo);
    }
    // Si siguen siendo demasiados, se sueltan los más viejos (el Map conserva el orden de llegada).
    for (const correo of this.registros.keys()) {
      if (this.registros.size <= MAX_CORREOS) break;
      this.registros.delete(correo);
    }
  }
}
