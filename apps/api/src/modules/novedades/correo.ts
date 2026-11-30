/**
 * Lógica pura de los avisos por correo: cuándo enviar y cómo se ve cada correo.
 * Sin base de datos ni red, para poder probarla sola.
 */

/** Espera tras la última pieza subida: si se suben varias seguidas, salen todas en un solo correo. */
export const ESPERA_TRAS_ULTIMA_MS = 60 * 60_000;
/** Pero si se siguen subiendo piezas sin parar, a las 24 horas se envía de todas formas. */
export const ESPERA_MAXIMA_MS = 24 * 60 * 60_000;
/** Piezas que se muestran en el correo; el resto queda en «ver todo el catálogo». */
export const MAX_PIEZAS_EN_CORREO = 12;

export interface PiezaCorreo {
  codigo: string;
  nombre: string;
  precio: number;
  material: string;
  foto: string | null;
}

/**
 * ¿Ya toca enviar el correo de piezas nuevas?
 * Sí cuando la última pieza lleva al menos una hora quieta, o cuando la más antigua ya lleva un día esperando.
 */
export function tocaEnviar(piezas: { creadoEn: Date; actualizadoEn: Date }[], ahora: Date) {
  if (!piezas.length) return false;
  const ultima = Math.max(...piezas.map((p) => p.actualizadoEn.getTime()));
  const primera = Math.min(...piezas.map((p) => p.creadoEn.getTime()));
  return ahora.getTime() - ultima >= ESPERA_TRAS_ULTIMA_MS || ahora.getTime() - primera >= ESPERA_MAXIMA_MS;
}

/** Correos válidos razonables; se guardan en minúsculas y sin espacios. */
export function normalizarEmail(email: string) {
  return email.trim().toLowerCase();
}

const precio = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

export function escapar(texto: string) {
  return texto.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// Colores de la marca (los mismos de la web), escritos en línea porque los correos no aceptan CSS externo.
const C = { noche: "#08080a", tarjeta: "#121216", borde: "#2a2a32", oro: "#d4af6a", marfil: "#f3ede1", humo: "#a7a3a0" };

function marco(contenido: string, pie: string) {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Auralight</title></head>
<body style="margin:0;padding:0;background:${C.noche};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.noche};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:Helvetica,Arial,sans-serif;color:${C.marfil};">
<tr><td align="center" style="padding-bottom:24px;font-size:20px;letter-spacing:6px;color:${C.oro};font-family:Georgia,serif;">AURALIGHT</td></tr>
${contenido}
<tr><td style="padding-top:32px;font-size:12px;line-height:18px;color:${C.humo};text-align:center;">${pie}</td></tr>
</table></td></tr></table></body></html>`;
}

function boton(href: string, texto: string) {
  return `<a href="${escapar(href)}" style="display:inline-block;background:${C.oro};color:${C.noche};text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:999px;font-size:15px;">${escapar(texto)}</a>`;
}

export function correoConfirmacion(enlaceConfirmar: string) {
  const html = marco(
    `<tr><td style="font-size:22px;font-family:Georgia,serif;padding-bottom:12px;">Confirma tu correo</td></tr>
<tr><td style="font-size:15px;line-height:22px;color:${C.marfil};padding-bottom:24px;">
Pediste que te avisemos cuando subamos piezas nuevas. Cada pieza es única: cuando se vende, no vuelve, así que te escribiremos apenas haya algo nuevo.
</td></tr>
<tr><td style="padding-bottom:8px;">${boton(enlaceConfirmar, "Sí, avísenme")}</td></tr>`,
    "Si no fuiste tú, ignora este correo y no te escribiremos más.",
  );
  const texto = `Confirma tu correo para recibir avisos de piezas nuevas de Auralight:\n${enlaceConfirmar}\n\nSi no fuiste tú, ignora este correo.`;
  return { asunto: "Confirma tus avisos de piezas nuevas", html, texto };
}

export function correoPiezasNuevas(piezas: PiezaCorreo[], sitioUrl: string, enlaceBaja: string) {
  const visibles = piezas.slice(0, MAX_PIEZAS_EN_CORREO);
  const hayMas = piezas.length > visibles.length;
  const filas = visibles
    .map((p) => {
      const enlace = `${sitioUrl}/pieza/${encodeURIComponent(p.codigo)}`;
      const foto = p.foto
        ? `<a href="${escapar(enlace)}"><img src="${escapar(p.foto)}" width="120" height="120" alt="${escapar(p.nombre)}" style="display:block;border-radius:12px;width:120px;height:120px;object-fit:cover;border:0;"></a>`
        : "";
      return `<tr><td style="padding:0 0 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.tarjeta};border:1px solid ${C.borde};border-radius:16px;">
<tr>${foto ? `<td width="120" style="padding:12px;">${foto}</td>` : ""}
<td style="padding:12px 16px;vertical-align:middle;">
<div style="font-size:12px;color:${C.humo};font-family:monospace;">#${escapar(p.codigo)}</div>
<div style="font-size:17px;font-family:Georgia,serif;padding:4px 0;"><a href="${escapar(enlace)}" style="color:${C.marfil};text-decoration:none;">${escapar(p.nombre)}</a></div>
<div style="font-size:13px;color:${C.humo};">${escapar(p.material)}</div>
<div style="font-size:16px;color:${C.oro};font-weight:bold;padding-top:6px;">${precio.format(p.precio)}</div>
</td></tr></table></td></tr>`;
    })
    .join("\n");

  const titulo = piezas.length === 1 ? "Llegó una pieza nueva" : `Llegaron ${piezas.length} piezas nuevas`;
  const html = marco(
    `<tr><td style="font-size:22px;font-family:Georgia,serif;padding-bottom:8px;">${titulo}</td></tr>
<tr><td style="font-size:15px;line-height:22px;color:${C.humo};padding-bottom:24px;">Cada una existe una sola vez. Si te gusta, pídela antes de que alguien más se la lleve.</td></tr>
${filas}
<tr><td align="center" style="padding-top:8px;">${boton(`${sitioUrl}/catalogo`, hayMas ? "Ver todas en el catálogo" : "Ver el catálogo")}</td></tr>`,
    `Recibes este correo porque pediste avisos de piezas nuevas en Auralight.<br><a href="${escapar(enlaceBaja)}" style="color:${C.humo};">No quiero recibir más avisos</a>`,
  );

  const texto = [
    `${titulo} en Auralight:`,
    "",
    ...visibles.map((p) => `#${p.codigo} ${p.nombre} (${p.material}) - ${precio.format(p.precio)}\n${sitioUrl}/pieza/${encodeURIComponent(p.codigo)}`),
    "",
    `Todo el catálogo: ${sitioUrl}/catalogo`,
    "",
    `Para no recibir más avisos: ${enlaceBaja}`,
  ].join("\n");

  return { asunto: `${titulo} en Auralight`, html, texto };
}
