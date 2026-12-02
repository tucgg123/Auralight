"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { eliminarPublicacion, guardarPublicacion, type EstadoFormulario } from "@/app/admin/acciones";
import type { PublicacionAdmin } from "@/lib/admin/api";
import { BotonEliminar } from "./BotonEliminar";
import { FotoUnica } from "./FotoUnica";
import { Aviso, BotonEnviar, Campo, claseCampo } from "./ui";

export function FormularioPublicacion({ publicacion: p }: { publicacion?: PublicacionAdmin }) {
  const [estado, accion, cargando] = useActionState(guardarPublicacion, {});
  const [borrado, setBorrado] = useState<EstadoFormulario>();
  const v = { ...estado.valores };

  return (
    <form action={accion} className="space-y-4" key={p ? undefined : estado.ok}>
      {p && <input type="hidden" name="id" value={p.id} />}
      <Campo etiqueta="Título">
        <input
          name="titulo"
          required
          minLength={3}
          maxLength={120}
          defaultValue={v.titulo ?? p?.titulo}
          placeholder="Llegó la colección de diciembre"
          className={claseCampo}
        />
      </Campo>

      <div>
        <p className="mb-1.5 text-sm text-marfil/90">Foto de portada (opcional)</p>
        <FotoUnica inicial={p?.imagenPublicId ? { publicId: p.imagenPublicId, url: p.imagen } : null} />
      </div>

      <Campo etiqueta="Texto" ayuda="Deja una línea en blanco para empezar un párrafo nuevo.">
        <textarea
          name="contenido"
          required
          minLength={10}
          maxLength={20000}
          rows={8}
          defaultValue={v.contenido ?? p?.contenido}
          placeholder="Cuéntales a tus clientes qué hay de nuevo…"
          className={claseCampo}
        />
      </Campo>

      <Campo etiqueta="Resumen (opcional)" ayuda="Sale en la tarjeta y al compartir el enlace. Si lo dejas vacío, se usa el comienzo del texto.">
        <input name="resumen" maxLength={280} defaultValue={v.resumen ?? p?.resumen} className={claseCampo} />
      </Campo>

      <label className="flex items-center gap-3 text-sm text-marfil">
        <input type="checkbox" name="publicada" defaultChecked={p?.publicada ?? true} className="size-5 accent-oro" />
        Publicar en la tienda (si lo desmarcas, queda como borrador)
      </label>

      <Aviso estado={estado} />
      <Aviso estado={borrado} />
      <div className="flex flex-wrap items-center gap-2">
        <BotonEnviar cargando={cargando}>{p ? "Guardar" : "Crear publicación"}</BotonEnviar>
        {p && <BotonEliminar que="la publicación" eliminar={() => eliminarPublicacion(p.id)} alTerminar={setBorrado} />}
        {p?.publicada && (
          <Link href={`/publicaciones/${p.slug}`} target="_blank" className="ml-auto inline-flex items-center gap-1 text-sm text-oro hover:underline">
            Ver en la tienda <ExternalLink size={14} />
          </Link>
        )}
      </div>
    </form>
  );
}
