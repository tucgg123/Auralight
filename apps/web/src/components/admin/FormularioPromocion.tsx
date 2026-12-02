"use client";

import { useActionState, useMemo, useState } from "react";
import clsx from "clsx";
import { Check, Gift, Layers, Search } from "lucide-react";
import { eliminarPromocion, guardarPromocion, type EstadoFormulario } from "@/app/admin/acciones";
import type { PromocionAdmin } from "@/lib/admin/api";
import { fotoCloudinary } from "@/lib/formas";
import { formatearPrecio } from "@/lib/formato";
import { FotoUnica } from "./FotoUnica";
import { BotonEliminar } from "./BotonEliminar";
import { Aviso, BotonEnviar, Campo, claseCampo } from "./ui";

/** Pieza que se puede poner en un combo. */
export interface PiezaElegible {
  id: string;
  codigo: string;
  nombre: string;
  precio: number;
  estado: string;
  foto: string | null;
}

export function FormularioPromocion({ promo, piezas }: { promo?: PromocionAdmin; piezas: PiezaElegible[] }) {
  const [tipo, setTipo] = useState<"COMBO" | "PROMO">(promo?.tipo ?? "COMBO");
  const [elegidas, setElegidas] = useState<string[]>(promo?.piezas.map((p) => p.id) ?? []);
  const [busqueda, setBusqueda] = useState("");
  const [estado, accion, cargando] = useActionState(async (prev: EstadoFormulario, f: FormData) => {
    const r = await guardarPromocion(prev, f);
    // Al crear, el formulario queda limpio para armar el siguiente.
    if (r.ok && !promo) {
      setElegidas([]);
      setBusqueda("");
    }
    return r;
  }, {});
  const [borrado, setBorrado] = useState<EstadoFormulario>();
  const v = { ...estado.valores };

  // Las piezas que ya estaban en el combo pueden haberse vendido: igual se muestran para poder quitarlas.
  const todas = useMemo(() => {
    const mapa = new Map<string, PiezaElegible>(piezas.map((p) => [p.id, p]));
    for (const p of promo?.piezas ?? []) if (!mapa.has(p.id)) mapa.set(p.id, p);
    return mapa;
  }, [piezas, promo]);

  const seleccion = elegidas.map((id) => todas.get(id)).filter((p): p is PiezaElegible => Boolean(p));
  const suma = seleccion.reduce((s, p) => s + p.precio, 0);
  const q = busqueda.trim().toLowerCase();
  const visibles = [...todas.values()].filter(
    (p) => !elegidas.includes(p.id) && (!q || p.nombre.toLowerCase().includes(q) || p.codigo.toLowerCase().includes(q)),
  );

  const alternar = (id: string) => setElegidas((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const combo = tipo === "COMBO";

  return (
    <form action={accion} className="space-y-4" key={promo ? undefined : estado.ok}>
      {promo && <input type="hidden" name="id" value={promo.id} />}
      <input type="hidden" name="tipo" value={tipo} />
      <input type="hidden" name="piezas" value={JSON.stringify(elegidas)} />

      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo">
        {(
          [
            ["COMBO", "Combo", "Varias piezas juntas por un precio", Layers],
            ["PROMO", "Promo", "Descuento, 2x1, envío gratis…", Gift],
          ] as const
        ).map(([valor, titulo, texto, Icono]) => (
          <button
            key={valor}
            type="button"
            role="radio"
            aria-checked={tipo === valor}
            onClick={() => setTipo(valor)}
            className={clsx(
              "rounded-xl border p-3 text-left transition",
              tipo === valor ? "border-oro bg-oro/10" : "border-borde bg-carbon hover:border-oro/50",
            )}
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-marfil">
              <Icono size={16} className="text-oro" aria-hidden="true" /> {titulo}
            </span>
            <span className="mt-1 block text-xs text-humo">{texto}</span>
          </button>
        ))}
      </div>

      <Campo etiqueta="Nombre">
        <input
          name="titulo"
          required
          minLength={3}
          maxLength={80}
          defaultValue={v.titulo ?? promo?.titulo}
          placeholder={combo ? "Combo Noche de Gala" : "10 % en todos los aretes"}
          className={claseCampo}
        />
      </Campo>

      <Campo etiqueta="Descripción (opcional)">
        <textarea
          name="descripcion"
          rows={2}
          maxLength={600}
          defaultValue={v.descripcion ?? promo?.descripcion}
          placeholder={combo ? "Collar y aretes que combinan, juntos con descuento." : "Toda la semana, en la tienda y en ferias."}
          className={claseCampo}
        />
      </Campo>

      {combo && (
        <div>
          <p className="mb-1.5 text-sm text-marfil/90">Piezas del combo</p>
          {seleccion.length > 0 ? (
            <ul className="mb-3 space-y-2">
              {seleccion.map((p) => (
                <li key={p.id}>
                  <FilaPieza pieza={p} elegida onClick={() => alternar(p.id)} />
                </li>
              ))}
              <li className="px-1 text-xs text-humo">Por separado suman {formatearPrecio(suma)}</li>
            </ul>
          ) : (
            <p className="mb-3 text-xs text-humo">Elige al menos 2 piezas de la lista.</p>
          )}
          <div className="rounded-xl border border-borde bg-carbon/60">
            <label className="flex items-center gap-2 border-b border-borde px-3">
              <Search size={16} className="text-humo" aria-hidden="true" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre o código"
                aria-label="Buscar pieza"
                className="w-full bg-transparent py-2.5 text-sm text-marfil placeholder:text-humo/60 focus:outline-none"
              />
            </label>
            <ul className="max-h-64 space-y-1 overflow-y-auto p-2">
              {visibles.slice(0, 50).map((p) => (
                <li key={p.id}>
                  <FilaPieza pieza={p} onClick={() => alternar(p.id)} />
                </li>
              ))}
              {visibles.length === 0 && <li className="p-2 text-xs text-humo">No hay más piezas disponibles.</li>}
            </ul>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta={combo ? "Precio del combo" : "Precio (opcional)"} ayuda={combo && suma ? `Sin descuento: ${formatearPrecio(suma)}` : undefined}>
          <input
            name="precio"
            inputMode="numeric"
            required={combo}
            defaultValue={v.precio ?? promo?.precio ?? ""}
            placeholder={combo && suma ? String(Math.round((suma * 0.9) / 1000) * 1000) : "Ej. 50000"}
            className={claseCampo}
          />
        </Campo>
        <Campo etiqueta="Hasta (opcional)" ayuda="Último día que se muestra">
          <input name="venceEn" type="date" defaultValue={v.venceEn ?? promo?.venceEn?.slice(0, 10) ?? ""} className={claseCampo} />
        </Campo>
      </div>

      <div>
        <p className="mb-1.5 text-sm text-marfil/90">Foto (opcional)</p>
        <FotoUnica
          inicial={promo?.imagenPublicId ? { publicId: promo.imagenPublicId, url: promo.imagen } : null}
          ayuda={combo ? "Sin foto, la tienda muestra las fotos de las piezas juntas." : "Sin foto, se muestra un ícono de regalo."}
        />
      </div>

      <label className="flex items-center gap-3 text-sm text-marfil">
        <input type="checkbox" name="activa" defaultChecked={promo?.activa ?? true} className="size-5 accent-oro" />
        Mostrar en la tienda
      </label>

      <Aviso estado={estado} />
      <Aviso estado={borrado} />
      <div className="flex flex-wrap gap-2">
        <BotonEnviar cargando={cargando}>{promo ? "Guardar" : combo ? "Crear combo" : "Crear promo"}</BotonEnviar>
        {promo && (
          <BotonEliminar
            que={combo ? "el combo" : "la promo"}
            eliminar={() => eliminarPromocion(promo.id)}
            alTerminar={setBorrado}
          />
        )}
      </div>
    </form>
  );
}

function FilaPieza({ pieza: p, elegida, onClick }: { pieza: PiezaElegible; elegida?: boolean; onClick: () => void }) {
  const noDisponible = p.estado === "VENDIDA" || p.estado === "OCULTA";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={Boolean(elegida)}
      className={clsx(
        "flex w-full items-center gap-3 rounded-lg p-1.5 text-left transition",
        elegida ? "border border-oro/50 bg-oro/10" : "hover:bg-grafito",
      )}
    >
      {p.foto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={fotoCloudinary(p.foto, 96)} alt="" className="size-10 shrink-0 rounded-md object-cover" />
      ) : (
        <span className="size-10 shrink-0 rounded-md bg-grafito" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-marfil">{p.nombre}</span>
        <span className="block text-xs text-humo">
          #{p.codigo} · {formatearPrecio(p.precio)}
          {p.estado === "RESERVADA" && " · apartada"}
          {noDisponible && <span className="text-red-300"> · {p.estado === "VENDIDA" ? "vendida" : "oculta"}</span>}
        </span>
      </span>
      <span
        className={clsx(
          "flex size-6 shrink-0 items-center justify-center rounded-full border",
          elegida ? "border-oro bg-oro text-noche" : "border-borde text-transparent",
        )}
      >
        <Check size={14} />
      </span>
    </button>
  );
}
