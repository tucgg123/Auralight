import Link from "next/link";
import { sitio } from "@/lib/config";
import { urlApiPublica } from "@/lib/datos";
import { BotonPreferenciasPrivacidad } from "./AvisoPrivacidad";
import { SuscripcionAvisos } from "./SuscripcionAvisos";
import { enlaceWhatsApp } from "@/lib/formato";

export function Pie() {
  return (
    <footer className="mt-24 border-t border-borde">
      {urlApiPublica && (
        <section aria-labelledby="titulo-avisos" className="border-b border-borde bg-carbon/50">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:gap-10">
            <div className="max-w-md">
              <h2 id="titulo-avisos" className="font-display text-xl text-marfil">
                Entérate primero de las piezas nuevas
              </h2>
              <p className="mt-1 text-sm text-humo">Cada pieza existe una sola vez. Déjanos tu correo y te avisamos cuando lleguen.</p>
            </div>
            <div className="w-full sm:max-w-md">
              <SuscripcionAvisos api={urlApiPublica} />
            </div>
          </div>
        </section>
      )}
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3">
        <div>
          <p className="font-display text-lg tracking-[0.18em] texto-oro">AURALIGHT</p>
          <p className="mt-2 text-sm text-humo">{sitio.lema}</p>
        </div>
        <nav className="flex flex-col gap-2 text-sm" aria-label="Pie de página">
          <Link href="/catalogo" className="text-marfil/80 hover:text-oro">Catálogo</Link>
          <Link href="/promos" className="text-marfil/80 hover:text-oro">Combos y promos</Link>
          <Link href="/publicaciones" className="text-marfil/80 hover:text-oro">Publicaciones</Link>
          <Link href="/vendidas" className="text-marfil/80 hover:text-oro">Piezas vendidas</Link>
          <Link href="/ferias" className="text-marfil/80 hover:text-oro">Próximas ferias</Link>
        </nav>
        <div className="text-sm">
          <p className="text-humo">¿Preguntas o encargos?</p>
          <a
            href={enlaceWhatsApp("Hola Auralight, tengo una pregunta.")}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block text-pavo-claro hover:underline"
          >
            Escríbenos por WhatsApp
          </a>
        </div>
      </div>
      <nav
        aria-label="Información legal"
        className="mx-auto flex max-w-6xl flex-wrap justify-center gap-x-5 gap-y-2 px-4 pb-4 text-xs"
      >
        <Link href="/terminos" className="text-marfil/80 hover:text-oro">Términos y condiciones</Link>
        <Link href="/privacidad" className="text-marfil/80 hover:text-oro">Política de privacidad</Link>
        <BotonPreferenciasPrivacidad />
      </nav>
      <p className="pb-8 text-center text-xs text-humo/70">
        © {new Date().getFullYear()} Auralight. Hecho con dedicación en Colombia.
      </p>
    </footer>
  );
}
