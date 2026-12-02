import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { Newspaper } from "lucide-react";
import { FormularioPublicacion } from "@/components/admin/FormularioPublicacion";
import { apiAdmin, type PublicacionAdmin } from "@/lib/admin/api";
import { fotoCloudinary } from "@/lib/formas";
import { formatearFecha } from "@/lib/formato";

export const metadata: Metadata = { title: "Publicaciones" };

export default async function Publicaciones() {
  const lista = await apiAdmin<PublicacionAdmin[]>("/admin/publicaciones");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl text-marfil">Publicaciones</h1>
        <p className="mt-1 text-sm text-humo">
          Novedades, colecciones o consejos. Se ven en{" "}
          <Link href="/publicaciones" target="_blank" className="text-oro hover:underline">
            Publicaciones
          </Link>{" "}
          y en el inicio de la tienda.
        </p>
      </div>

      <details className="rounded-2xl border border-oro/40 bg-carbon/60 p-4 sm:p-6" open={lista.length === 0}>
        <summary className="cursor-pointer text-sm font-semibold text-oro">+ Nueva publicación</summary>
        <div className="mt-4">
          <FormularioPublicacion />
        </div>
      </details>

      <ul className="space-y-3">
        {lista.map((p) => (
          <li key={p.id}>
            <details className="rounded-2xl border border-borde bg-carbon/60 p-4">
              <summary className="cursor-pointer list-none">
                <div className="flex items-start gap-3">
                  {p.imagen ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={fotoCloudinary(p.imagen, 120)} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-grafito text-oro">
                      <Newspaper size={22} />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-marfil">{p.titulo}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm text-humo">{p.resumen}</p>
                  </div>
                  <div className="shrink-0 text-right text-xs">
                    <span className={clsx(p.publicada ? "text-pavo-claro" : "text-humo")}>{p.publicada ? "Publicada" : "Borrador"}</span>
                    {p.publicadaEn && <p className="mt-1 text-humo">{formatearFecha(p.publicadaEn)}</p>}
                  </div>
                </div>
              </summary>
              <div className="mt-4 border-t border-borde pt-4">
                <FormularioPublicacion publicacion={p} />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
