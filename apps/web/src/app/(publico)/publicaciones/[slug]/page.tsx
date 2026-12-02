import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BotonWhatsApp } from "@/components/BotonWhatsApp";
import { publicacionPorSlug, publicaciones } from "@/lib/datos";
import { formatearFecha } from "@/lib/formato";
import { fotoAncha, parrafos } from "@/lib/promos";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 60;

export async function generateStaticParams() {
  try {
    return (await publicaciones()).map((p) => ({ slug: p.slug }));
  } catch {
    return []; // Si la API está dormida durante el build, se generan al primer visitante.
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await publicacionPorSlug((await params).slug);
  if (!p) return { title: "Publicación no encontrada" };
  return {
    title: p.titulo,
    description: p.resumen,
    alternates: { canonical: `/publicaciones/${p.slug}` },
    openGraph: {
      title: p.titulo,
      description: p.resumen,
      url: `/publicaciones/${p.slug}`,
      type: "article",
      publishedTime: p.publicadaEn,
      ...(p.imagen ? { images: [fotoAncha(p.imagen, 1200, 1200 / 630)] } : {}),
    },
  };
}

export default async function DetallePublicacion({ params }: Props) {
  const p = await publicacionPorSlug((await params).slug);
  if (!p) notFound();

  return (
    <article className="mx-auto max-w-3xl px-4 pt-6">
      <Link href="/publicaciones" className="inline-flex items-center gap-1 text-sm text-humo hover:text-oro">
        <ChevronLeft size={16} /> Publicaciones
      </Link>
      <p className="mt-6 text-sm text-humo">{formatearFecha(p.publicadaEn)}</p>
      <h1 className="mt-1 text-balance font-display text-3xl text-marfil sm:text-4xl">{p.titulo}</h1>
      {p.imagen && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={fotoAncha(p.imagen, 900)}
          srcSet={`${fotoAncha(p.imagen, 900)} 1x, ${fotoAncha(p.imagen, 1800)} 2x`}
          alt=""
          className="mt-6 aspect-video w-full rounded-2xl border border-borde object-cover"
        />
      )}
      <div className="mt-6 space-y-4 text-base leading-relaxed text-marfil/90">
        {parrafos(p.contenido ?? "").map((texto, i) => (
          <p key={i} className="whitespace-pre-line">
            {texto}
          </p>
        ))}
      </div>
      <div className="mt-10 flex flex-col gap-3 rounded-2xl border border-borde bg-carbon p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-marfil/85">¿Te gustó algo? Cada pieza existe una sola vez.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/catalogo" className="inline-flex items-center rounded-full border border-borde px-5 py-2.5 text-sm text-marfil hover:border-oro/60">
            Ver catálogo
          </Link>
          <BotonWhatsApp mensaje={`Hola Auralight, vi la publicación «${p.titulo}» y quiero saber más.`} className="py-2.5">
            Escríbenos
          </BotonWhatsApp>
        </div>
      </div>
    </article>
  );
}
