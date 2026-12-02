import Link from "next/link";
import clsx from "clsx";
import { CalendarClock, Gift, Layers } from "lucide-react";
import { fotoCloudinary } from "@/lib/formas";
import { formatearFecha, formatearPrecio } from "@/lib/formato";
import { ahorroDe, mensajePromocion } from "@/lib/promos";
import type { Promocion } from "@/lib/tipos";
import { BotonWhatsApp } from "./BotonWhatsApp";
import { FotoPieza } from "./FotoPieza";

/** Foto propia de la promo o, si no tiene, las fotos de sus piezas una al lado de la otra. */
function Portada({ promo }: { promo: Promocion }) {
  if (promo.imagen) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={fotoCloudinary(promo.imagen, 600)}
        srcSet={`${fotoCloudinary(promo.imagen, 600)} 1x, ${fotoCloudinary(promo.imagen, 1200)} 2x`}
        alt={promo.titulo}
        loading="lazy"
        className="aspect-square w-full object-cover"
      />
    );
  }
  if (promo.piezas.length === 0) {
    return (
      <div className="flex aspect-[2/1] w-full items-center justify-center bg-gradient-to-br from-oro/20 via-carbon to-pavo/20">
        <Gift size={64} className="text-oro" aria-hidden="true" />
      </div>
    );
  }
  const piezas = promo.piezas.slice(0, 4);
  return (
    // Dos o tres piezas van en fila; cuatro, en cuadrícula de 2 × 2.
    <div
      className={clsx(
        "grid w-full gap-0.5 bg-borde",
        piezas.length === 2 && "aspect-[2/1] grid-cols-2",
        piezas.length === 3 && "aspect-[3/1] grid-cols-3",
        piezas.length >= 4 && "aspect-square grid-cols-2",
      )}
    >
      {piezas.map((x) => (
        <FotoPieza
          key={x.codigo}
          pieza={{ nombre: x.nombre, imagenes: x.foto ? [x.foto] : [], acento: x.acento, categoria: x.categoria }}
          ancho={300}
          className="h-full w-full"
        />
      ))}
    </div>
  );
}

export function TarjetaPromocion({ promo }: { promo: Promocion }) {
  const ahorro = ahorroDe(promo);
  const apartada = promo.piezas.some((x) => x.estado === "RESERVADA");
  const combo = promo.tipo === "COMBO";

  return (
    <article id={promo.id} className="flex scroll-mt-24 flex-col overflow-hidden rounded-2xl border border-oro/30 bg-carbon">
      <div className="relative">
        <Portada promo={promo} />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-gradient-to-b from-oro-claro to-oro px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-noche">
          {combo ? <Layers size={12} aria-hidden="true" /> : <Gift size={12} aria-hidden="true" />}
          {combo ? "Combo" : "Promo"}
        </span>
        {ahorro > 0 && (
          <span className="absolute right-3 top-3 rounded-full bg-pavo px-2.5 py-0.5 text-[11px] font-semibold text-white">
            Ahorras {formatearPrecio(ahorro)}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-xl text-marfil">{promo.titulo}</h3>
          {promo.ejemplo && (
            <span className="rounded-full bg-grafito px-2 py-0.5 text-[10px] uppercase tracking-wider text-humo">Ejemplo</span>
          )}
        </div>
        {promo.descripcion && <p className="mt-2 text-sm text-marfil/80">{promo.descripcion}</p>}

        {promo.piezas.length > 0 && (
          <ul className="mt-4 space-y-1.5 text-sm">
            {promo.piezas.map((x) => (
              <li key={x.codigo} className="flex items-baseline justify-between gap-3">
                <Link href={`/pieza/${x.codigo}`} className="text-marfil/90 hover:text-oro">
                  {x.nombre} <span className="font-mono text-xs text-humo">#{x.codigo}</span>
                  {x.estado === "RESERVADA" && <span className="ml-1 text-xs text-zafiro">(apartada)</span>}
                </Link>
                <span className="shrink-0 text-humo">{formatearPrecio(x.precio)}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto pt-5">
          {(promo.precio !== null || promo.precioNormal !== null) && (
            <p className="flex items-baseline gap-2">
              <span className="font-display text-2xl text-oro">{formatearPrecio(promo.precio ?? promo.precioNormal!)}</span>
              {ahorro > 0 && <span className="text-sm text-humo line-through">{formatearPrecio(promo.precioNormal!)}</span>}
            </p>
          )}
          {promo.venceEn && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-humo">
              <CalendarClock size={14} aria-hidden="true" /> Hasta el {formatearFecha(promo.venceEn).toLowerCase()}
            </p>
          )}
          {apartada && (
            <p className="mt-2 text-xs text-zafiro">Alguien apartó una de estas piezas. Escríbenos y te contamos si se libera.</p>
          )}
          <BotonWhatsApp mensaje={mensajePromocion(promo)} className="mt-4 w-full">
            {combo ? "Quiero este combo" : "Me interesa"}
          </BotonWhatsApp>
        </div>
      </div>
    </article>
  );
}
