import type { NextFunction, Request, Response } from "express";

/**
 * Cabeceras de seguridad para todas las respuestas de la API (lo esencial de helmet, sin otra dependencia).
 * La API solo devuelve JSON, así que se le prohíbe al navegador ejecutar o incrustar cualquier cosa.
 * /docs (Swagger) necesita sus propios scripts y estilos, por eso queda fuera de la CSP estricta.
 */
export function cabecerasSeguridad(req: Request, res: Response, next: NextFunction) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  if (!req.path.startsWith("/docs")) {
    res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  }
  next();
}
