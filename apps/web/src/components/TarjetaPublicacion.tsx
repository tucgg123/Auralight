import Link from "next/link";
import { Newspaper } from "lucide-react";
import { formatearFecha } from "@/lib/formato";
import { fotoAncha } from "@/lib/promos";
import type { Publicacion } from "@/lib/tipos";

export function TarjetaPublicacion({ publicacion: p }: { publicacion: Publicacion }) {
  return (
    <Link
      href={`/publicaciones/${p.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-borde bg-carbon transition hover:-translate-y-0.5 hover:border-oro/50"
    >
      {p.imagen ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={fotoAncha(p.imagen, 640)}
          srcSet={`${fotoAncha(p.imagen, 640)} 1x, ${fotoAncha(p.imagen, 1280)} 2x`}
          alt=""
          loading="lazy"
          className="aspect-video w-full object-cover transition duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="flex aspect-video w-full items-center justify-center bg-gradient-to-br from-pavo/20 via-carbon to-oro/15">
          <Newspaper size={44} className="text-oro/80" aria-hidden="true" />
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs text-humo">{formatearFecha(p.publicadaEn)}</p>
        <h3 className="mt-1 font-display text-lg text-marfil group-hover:text-oro-claro">{p.titulo}</h3>
        {p.resumen && <p className="mt-2 line-clamp-3 text-sm text-marfil/75">{p.resumen}</p>}
        <span className="mt-auto pt-4 text-sm text-oro">Leer más →</span>
      </div>
    </Link>
  );
}
