"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { fotoCloudinary } from "@/lib/formas";
import { SubidorFotos } from "./SubidorFotos";

/** Una sola foto opcional (portada de una promo o una publicación). Va al formulario en un campo oculto. */
export function FotoUnica({
  nombre = "imagenPublicId",
  inicial,
  ayuda,
}: {
  nombre?: string;
  inicial?: { publicId: string; url: string | null } | null;
  ayuda?: string;
}) {
  const [foto, setFoto] = useState(inicial?.publicId ? inicial : null);

  return (
    <div>
      <input type="hidden" name={nombre} value={foto?.publicId ?? ""} />
      {foto ? (
        <div className="relative w-40">
          {foto.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fotoCloudinary(foto.url, 320)} alt="Foto elegida" className="aspect-square w-40 rounded-xl border border-borde object-cover" />
          ) : (
            <div className="flex aspect-square w-40 items-center justify-center rounded-xl border border-borde text-xs text-humo">Foto</div>
          )}
          <button
            type="button"
            onClick={() => setFoto(null)}
            aria-label="Quitar foto"
            className="absolute -right-2 -top-2 rounded-full border border-borde bg-noche p-1.5 text-marfil hover:text-red-300"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <SubidorFotos maximo={1} onSubida={(f) => setFoto(f)} />
      )}
      {ayuda && <p className="mt-1.5 text-xs text-humo">{ayuda}</p>}
    </div>
  );
}
