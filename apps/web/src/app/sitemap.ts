import type { MetadataRoute } from "next";
import { sitio } from "@/lib/config";
import { piezasPublicas, piezasVendidas, publicaciones } from "@/lib/datos";

export const revalidate = 3600;

/** sitemap.xml: páginas fijas + cada pieza (las vendidas también, porque siguen en la galería). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const url = (ruta: string) => `${sitio.url}${ruta}`;
  const [publicas, vendidas, posts] = await Promise.all([
    piezasPublicas().catch(() => []),
    piezasVendidas().catch(() => []),
    publicaciones().catch(() => []),
  ]);
  const ultima = publicas[0]?.creadaEn ? new Date(publicas[0].creadaEn) : new Date();

  return [
    { url: url("/"), lastModified: ultima, changeFrequency: "daily", priority: 1 },
    { url: url("/catalogo"), lastModified: ultima, changeFrequency: "daily", priority: 0.9 },
    { url: url("/promos"), changeFrequency: "weekly", priority: 0.7 },
    { url: url("/publicaciones"), changeFrequency: "weekly", priority: 0.6 },
    ...posts.map((p) => ({
      url: url(`/publicaciones/${p.slug}`),
      lastModified: new Date(p.publicadaEn),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    { url: url("/vendidas"), changeFrequency: "weekly", priority: 0.5 },
    { url: url("/ferias"), changeFrequency: "weekly", priority: 0.6 },
    { url: url("/terminos"), changeFrequency: "yearly", priority: 0.2 },
    { url: url("/privacidad"), changeFrequency: "yearly", priority: 0.2 },
    ...publicas.map((p) => ({
      url: url(`/pieza/${p.codigo}`),
      lastModified: new Date(p.creadaEn),
      changeFrequency: "weekly" as const,
      priority: 0.8,
      images: p.imagenes.slice(0, 1),
    })),
    ...vendidas.map((p) => ({
      url: url(`/pieza/${p.codigo}`),
      lastModified: new Date(p.vendidaEn ?? p.creadaEn),
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ];
}
