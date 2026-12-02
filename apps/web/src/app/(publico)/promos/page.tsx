import type { Metadata } from "next";
import Link from "next/link";
import { BotonWhatsApp } from "@/components/BotonWhatsApp";
import { TarjetaPromocion } from "@/components/TarjetaPromocion";
import { promociones } from "@/lib/datos";

export const metadata: Metadata = {
  alternates: { canonical: "/promos" },
  title: "Combos y promos",
  description: "Combos de accesorios y promociones de Auralight: piezas únicas que combinan, juntas por un mejor precio.",
};

export const revalidate = 60;

export default async function Promos() {
  const lista = await promociones();
  const combos = lista.filter((p) => p.tipo === "COMBO");
  const promos = lista.filter((p) => p.tipo === "PROMO");

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10">
      <h1 className="font-display text-3xl text-marfil sm:text-4xl">Combos y promos</h1>
      <p className="mt-2 max-w-2xl text-sm text-humo">
        Piezas que combinan, juntas por un mejor precio. Como cada pieza es única, cuando una se vende el combo se acaba.
      </p>

      {lista.length === 0 && (
        <div className="mt-10 rounded-2xl border border-dashed border-borde p-8 text-center text-sm text-humo">
          <p>Por ahora no hay promos activas. Mira el catálogo o escríbenos: siempre podemos armarte un combo.</p>
          <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/catalogo" className="text-oro hover:underline">
              Ver catálogo
            </Link>
            <BotonWhatsApp mensaje="Hola Auralight, ¿me pueden armar un combo de accesorios?" variante="secundario">
              Pide tu combo
            </BotonWhatsApp>
          </div>
        </div>
      )}

      {combos.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xs uppercase tracking-[0.25em] text-pavo-claro">Combos</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {combos.map((p) => (
              <TarjetaPromocion key={p.id} promo={p} />
            ))}
          </div>
        </section>
      )}

      {promos.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xs uppercase tracking-[0.25em] text-pavo-claro">Promociones</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {promos.map((p) => (
              <TarjetaPromocion key={p.id} promo={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
