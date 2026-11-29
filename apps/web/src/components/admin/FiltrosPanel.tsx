"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import clsx from "clsx";
import { publicos } from "@/lib/publico";

/**
 * Los mismos filtros del catálogo, para encontrar piezas rápido en el panel.
 * Cambiar uno conserva la búsqueda y el estado elegidos.
 */
export function FiltrosPanel({
  categorias,
  materiales,
}: {
  categorias: { slug: string; nombre: string }[];
  materiales: readonly string[];
}) {
  const router = useRouter();
  const ruta = usePathname();
  const params = useSearchParams();
  const [cargando, iniciar] = useTransition();

  function cambiar(clave: string, valor: string) {
    const nuevos = new URLSearchParams(params);
    if (valor) nuevos.set(clave, valor);
    else nuevos.delete(clave);
    const qs = nuevos.toString();
    iniciar(() => router.replace(qs ? `${ruta}?${qs}` : ruta, { scroll: false }));
  }

  const hayFiltros = ["categoria", "material", "para", "orden"].some((k) => params.get(k));
  const select =
    "mt-1 w-full appearance-none rounded-xl border border-borde bg-carbon px-3 py-2.5 text-sm text-marfil focus:border-oro";

  const campos: { clave: string; texto: string; vacio: string; opciones: { valor: string; texto: string }[] }[] = [
    { clave: "categoria", texto: "Categoría", vacio: "Todas", opciones: categorias.map((c) => ({ valor: c.slug, texto: c.nombre })) },
    { clave: "material", texto: "Material", vacio: "Todos", opciones: materiales.map((m) => ({ valor: m, texto: m })) },
    { clave: "para", texto: "Para", vacio: "Todos", opciones: publicos.map((p) => ({ valor: p.valor, texto: p.texto })) },
    {
      clave: "orden",
      texto: "Ordenar",
      vacio: "Recientes",
      opciones: [
        { valor: "precio-asc", texto: "Menor precio" },
        { valor: "precio-desc", texto: "Mayor precio" },
        { valor: "codigo", texto: "Código" },
      ],
    },
  ];

  return (
    <div className={clsx("mt-3 transition-opacity", cargando && "opacity-60")} aria-busy={cargando}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {campos.map((c) => (
          <label key={c.clave} className="text-xs text-humo">
            {c.texto}
            <select className={select} value={params.get(c.clave) ?? ""} onChange={(e) => cambiar(c.clave, e.target.value)}>
              <option value="">{c.vacio}</option>
              {c.opciones.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.texto}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {hayFiltros && (
        <button
          type="button"
          onClick={() => {
            const nuevos = new URLSearchParams();
            for (const k of ["q", "estado"]) if (params.get(k)) nuevos.set(k, params.get(k)!);
            const qs = nuevos.toString();
            iniciar(() => router.replace(qs ? `${ruta}?${qs}` : ruta, { scroll: false }));
          }}
          className="mt-2 text-xs text-oro hover:underline"
        >
          Quitar filtros
        </button>
      )}
    </div>
  );
}
