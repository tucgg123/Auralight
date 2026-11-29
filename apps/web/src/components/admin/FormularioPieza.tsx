"use client";

import { useActionState, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { guardarPieza } from "@/app/admin/acciones";
import { sugerirConIa, type SugerenciaIa } from "@/app/admin/acciones-ia";
import clsx from "clsx";
import { fotoCloudinary } from "@/lib/formas";
import { publicos } from "@/lib/publico";
import { SubidorFotos } from "./SubidorFotos";
import { Aviso, BotonEnviar, Campo, Girando, claseCampo } from "./ui";

interface Valores {
  id?: string;
  nombre?: string;
  categoria?: string;
  material?: string;
  precio?: number;
  descripcion?: string;
  publico?: string;
}

const materialesSugeridos = [
  "Acero inoxidable",
  "Acero inoxidable dorado",
  "Acero inoxidable negro",
  "Baño de oro",
  "Plata 925",
  "Aleación plateada",
  "Hilo trenzado",
  "Hilo encerado",
];

export function FormularioPieza({
  categorias,
  valores = {},
  ia = false,
}: {
  categorias: { slug: string; nombre: string }[];
  valores?: Valores;
  /** Si la API tiene Gemini configurado: al subir la primera foto se piden sugerencias. */
  ia?: boolean;
}) {
  const [estado, accion, cargando] = useActionState(guardarPieza, {});
  const [fotos, setFotos] = useState<{ publicId: string; url: string }[]>([]);
  const formulario = useRef<HTMLFormElement>(null);
  const [pensando, setPensando] = useState(false);
  /** Para pedir la sugerencia automática una sola vez, aunque se suban varias fotos a la vez. */
  const sugeridaSola = useRef(false);
  const [avisoIa, setAvisoIa] = useState<{ error?: string; ok?: string }>();
  const nueva = !valores.id;

  /**
   * Llena el formulario con lo que propone la IA. Los campos son no controlados, así que se
   * escriben directo. Con `soloVacios`, no pisa lo que el administrador ya escribió.
   */
  function aplicar(s: SugerenciaIa, soloVacios: boolean) {
    const f = formulario.current;
    if (!f) return;
    const poner = (nombre: string, valor: string | null) => {
      const campo = f.elements.namedItem(nombre) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
      if (campo && valor && (!soloVacios || !campo.value)) campo.value = valor;
    };
    poner("nombre", s.nombre);
    poner("material", s.material);
    poner("descripcion", s.descripcion);
    poner("categoria", s.categoria);
    const radio = f.querySelector<HTMLInputElement>(`input[name="publico"][value="${s.publico}"]`);
    if (radio && (!soloVacios || f.querySelector<HTMLInputElement>('input[name="publico"]:checked')?.value === "UNISEX")) {
      radio.checked = true;
    }
  }

  async function sugerir(publicId: string, soloVacios: boolean) {
    setPensando(true);
    setAvisoIa(undefined);
    const r = await sugerirConIa(publicId);
    setPensando(false);
    if ("error" in r) {
      setAvisoIa({ error: r.error });
      return;
    }
    aplicar(r, soloVacios);
    setAvisoIa({ ok: "Listo: la IA llenó los datos. Revísalos y ajusta lo que quieras antes de publicar." });
  }
  // Si hubo un error, se vuelve a llenar con lo que se envió.
  const v = { ...valores, ...estado.valores, precio: estado.valores?.precio ?? valores.precio?.toLocaleString("es-CO") };

  return (
    <form ref={formulario} action={accion} className="space-y-5">
      {valores.id && <input type="hidden" name="id" value={valores.id} />}

      {nueva && (
        <div>
          <input type="hidden" name="fotos" value={JSON.stringify(fotos.map((f) => f.publicId))} />
          {fotos.length > 0 && (
            <ul className="mb-3 grid grid-cols-4 gap-2">
              {fotos.map((f, i) => (
                <li key={f.publicId} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={fotoCloudinary(f.url, 200)} alt={`Foto ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" />
                  {i === 0 && (
                    <span className="absolute bottom-1 left-1 rounded bg-noche/80 px-1.5 text-[10px] text-oro">Principal</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setFotos((l) => l.filter((x) => x.publicId !== f.publicId))}
                    className="absolute right-1 top-1 rounded-full bg-noche/80 p-1 text-marfil"
                    aria-label={`Quitar foto ${i + 1}`}
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <SubidorFotos
            grande={fotos.length === 0}
            actuales={fotos.length}
            onSubida={(f) => {
              setFotos((l) => [...l, f]);
              // Con la primera foto se pide la sugerencia sola, sin pisar lo ya escrito.
              if (ia && !sugeridaSola.current) {
                sugeridaSola.current = true;
                void sugerir(f.publicId, true);
              }
            }}
          />
          {ia && fotos.length > 0 && (
            <div className="mt-3 space-y-2">
              <button
                type="button"
                disabled={pensando}
                onClick={() => sugerir(fotos[0].publicId, false)}
                className="inline-flex items-center gap-2 rounded-full border border-oro/40 px-4 py-2 text-sm text-oro transition hover:border-oro hover:bg-oro/10 disabled:opacity-60"
              >
                {pensando ? <Girando /> : <Sparkles size={16} aria-hidden="true" />}
                {pensando ? "La IA está mirando la foto…" : "Sugerir otra vez con IA"}
              </button>
              <div aria-live="polite">
                <Aviso estado={avisoIa} />
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Precio">
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-humo">$</span>
            <input
              name="precio"
              inputMode="numeric"
              pattern="[0-9.]*"
              required
              defaultValue={v.precio ?? ""}
              placeholder="25.000"
              className={`${claseCampo} pl-7`}
              onChange={(e) => {
                const n = e.target.value.replace(/\D/g, "");
                e.target.value = n ? Number(n).toLocaleString("es-CO") : "";
              }}
            />
          </div>
        </Campo>
        <Campo etiqueta="Categoría">
          <select name="categoria" required defaultValue={v.categoria ?? ""} className={claseCampo}>
            <option value="" disabled>
              Elegir…
            </option>
            {categorias.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.nombre}
              </option>
            ))}
          </select>
        </Campo>
      </div>

      <fieldset>
        <legend className="mb-1.5 block text-sm text-marfil/90">¿Para quién es?</legend>
        <div className="grid grid-cols-3 gap-2">
          {publicos.map((p) => (
            <label key={p.valor} className="cursor-pointer">
              <input
                type="radio"
                name="publico"
                value={p.valor}
                defaultChecked={(v.publico ?? "UNISEX") === p.valor}
                className="peer sr-only"
              />
              <span
                className={clsx(
                  "block rounded-xl border border-borde bg-carbon py-3 text-center text-sm text-marfil/85 transition",
                  "peer-checked:border-oro peer-checked:bg-oro/15 peer-checked:text-oro peer-focus-visible:ring-2 peer-focus-visible:ring-oro/60",
                )}
              >
                {p.texto}
              </span>
            </label>
          ))}
        </div>
        <span className="mt-1 block text-xs text-humo">Unisex aparece tanto en el filtro de hombre como en el de mujer.</span>
      </fieldset>

      <Campo etiqueta="Nombre" ayuda="Así aparece en el catálogo. Ej.: Anillo Serpiente Esmeralda">
        <input name="nombre" required minLength={2} maxLength={80} defaultValue={v.nombre} className={claseCampo} />
      </Campo>

      <Campo etiqueta="Material">
        <input
          name="material"
          required
          minLength={2}
          maxLength={80}
          list="materiales"
          defaultValue={v.material}
          className={claseCampo}
        />
        <datalist id="materiales">
          {materialesSugeridos.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </Campo>

      <Campo etiqueta="Descripción (opcional)">
        <textarea
          name="descripcion"
          rows={3}
          maxLength={1000}
          defaultValue={v.descripcion}
          className={claseCampo}
          placeholder="Detalles, medidas, para quién es ideal…"
        />
      </Campo>

      <Aviso estado={estado} />
      <BotonEnviar cargando={cargando} className="w-full sm:w-auto sm:px-10">{nueva ? "Publicar pieza" : "Guardar cambios"}</BotonEnviar>
    </form>
  );
}
