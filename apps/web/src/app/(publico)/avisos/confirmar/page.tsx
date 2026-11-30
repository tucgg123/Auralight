import type { Metadata } from "next";
import Link from "next/link";
import { AccionAviso } from "@/components/AccionAviso";
import { urlApiPublica } from "@/lib/datos";

export const metadata: Metadata = { title: "Confirma tus avisos", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ConfirmarAvisos({ searchParams }: Props) {
  const { token } = await searchParams;
  const valido = typeof token === "string" && /^[A-Za-z0-9_-]{20,64}$/.test(token);

  return (
    <section className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-3xl text-marfil">Confirma tus avisos</h1>
      {urlApiPublica && valido ? (
        <>
          <p className="mt-3 mb-8 text-sm text-humo">Confirma que quieres recibir un correo cuando Auralight suba piezas nuevas.</p>
          <AccionAviso api={urlApiPublica} accion="confirmar" token={token} />
        </>
      ) : (
        <>
          <p className="mt-3 text-sm text-humo">Este enlace no es válido. Revisa que lo hayas copiado completo desde el correo.</p>
          <Link href="/catalogo" className="mt-6 inline-block text-oro hover:underline">
            Ir al catálogo
          </Link>
        </>
      )}
    </section>
  );
}
