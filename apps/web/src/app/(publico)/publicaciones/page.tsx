import type { Metadata } from "next";
import { TarjetaPublicacion } from "@/components/TarjetaPublicacion";
import { publicaciones } from "@/lib/datos";

export const metadata: Metadata = {
  alternates: { canonical: "/publicaciones" },
  title: "Publicaciones",
  description: "Novedades, colecciones, consejos y todo lo que pasa en Auralight.",
};

export const revalidate = 60;

export default async function Publicaciones() {
  const lista = await publicaciones();
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10">
      <h1 className="font-display text-3xl text-marfil sm:text-4xl">Publicaciones</h1>
      <p className="mt-2 text-sm text-humo">Novedades, colecciones y consejos para cuidar tus piezas.</p>
      {lista.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-dashed border-borde p-8 text-center text-sm text-humo">
          Muy pronto vamos a publicar novedades aquí.
        </p>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((p) => (
            <TarjetaPublicacion key={p.slug} publicacion={p} />
          ))}
        </div>
      )}
    </div>
  );
}
