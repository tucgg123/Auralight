import type { Metadata } from "next";
import { ListaDeseos } from "@/components/ListaDeseos";
import { urlApiPublica } from "@/lib/datos";

export const metadata: Metadata = {
  title: "Tu lista de deseos",
  description: "Las piezas que guardaste para ver después.",
  robots: { index: false },
};

export default function PaginaDeseos() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10">
      <h1 className="font-display text-3xl text-marfil sm:text-4xl">Tu lista de deseos</h1>
      <p className="mt-2 max-w-2xl text-sm text-humo">
        Las piezas que guardaste con el corazón. Se quedan en este celular o computador, sin crear cuenta. Ojo: guardarla
        no la aparta; si alguien más la pide primero, se va.
      </p>
      <ListaDeseos api={urlApiPublica} />
    </div>
  );
}
