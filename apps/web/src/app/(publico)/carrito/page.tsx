import type { Metadata } from "next";
import { Carrito } from "@/components/Carrito";
import { urlApiPublica } from "@/lib/datos";

export const metadata: Metadata = {
  title: "Tu carrito",
  description: "Las piezas que elegiste, para pedirlas todas en un solo mensaje de WhatsApp.",
  robots: { index: false },
};

export default function PaginaCarrito() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10">
      <h1 className="font-display text-3xl text-marfil sm:text-4xl">Tu carrito</h1>
      <p className="mt-2 max-w-2xl text-sm text-humo">
        Junta las piezas que te gustan y pídelas todas en un solo mensaje. Recuerda: cada pieza es única, así que no
        queda apartada hasta que hagas el pedido.
      </p>
      <Carrito api={urlApiPublica} />
    </div>
  );
}
