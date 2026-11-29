import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Barras, Cifra, GraficaMeses } from "@/components/admin/Graficas";
import { apiAdmin } from "@/lib/admin/api";
import { nombresCanal } from "@/lib/admin/canales";
import { periodos, type Estadisticas as Datos } from "@/lib/admin/estadisticas";
import { formatearPrecio } from "@/lib/formato";
import { textoPublico } from "@/lib/publico";

export const metadata: Metadata = { title: "Estadísticas" };

const fechaCorta = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });

function Seccion({ titulo, children, className }: { titulo: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={clsx("rounded-2xl border border-borde bg-carbon/60 p-4 sm:p-5", className)}>
      <h2 className="mb-4 text-sm font-medium text-marfil">{titulo}</h2>
      {children}
    </section>
  );
}

/** «+25 % frente al mes pasado», con flecha e icono además del color. */
function Cambio({ actual, anterior, comparacion }: { actual: number; anterior: number; comparacion: string }) {
  if (anterior === 0) return actual > 0 ? <span>Sin ventas en {comparacion}</span> : null;
  const pct = Math.round(((actual - anterior) / anterior) * 100);
  const sube = pct >= 0;
  const Icono = sube ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-0.5">
      <Icono size={14} aria-hidden="true" className={sube ? "text-pavo-claro" : "text-red-300"} />
      <span className="text-marfil/90">
        {sube ? "+" : ""}
        {pct} %
      </span>{" "}
      frente a {comparacion}
    </span>
  );
}

export default async function Estadisticas({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const pedido = (await searchParams).periodo;
  const periodo = periodos.find((p) => p.valor === pedido) ?? periodos[0];
  const e = await apiAdmin<Datos>(`/admin/estadisticas?periodo=${periodo.valor}`);
  const r = e.resumen;
  const sinVentas = r.piezas === 0;

  return (
    <div className="mx-auto min-w-0 max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-2xl text-marfil">Estadísticas</h1>
        <nav aria-label="Periodo" className="flex rounded-full border border-borde bg-carbon p-1 text-sm">
          {periodos.map((p) => (
            <Link
              key={p.valor}
              href={p.valor === "mes" ? "/admin/estadisticas" : `/admin/estadisticas?periodo=${p.valor}`}
              aria-current={p.valor === periodo.valor ? "page" : undefined}
              className={clsx(
                "rounded-full px-3 py-1.5 transition",
                p.valor === periodo.valor ? "bg-oro text-noche" : "text-marfil/80 hover:text-oro",
              )}
            >
              {p.texto}
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra
          titulo="Ingresos"
          valor={formatearPrecio(r.ingresos)}
          destacada
          detalle={e.anterior && <Cambio actual={r.ingresos} anterior={e.anterior.ingresos} comparacion={periodo.comparacion} />}
        />
        <Cifra
          titulo="Piezas vendidas"
          valor={String(r.piezas)}
          detalle={e.anterior && <Cambio actual={r.piezas} anterior={e.anterior.piezas} comparacion={periodo.comparacion} />}
        />
        <Cifra
          titulo="Precio promedio"
          valor={sinVentas ? "—" : formatearPrecio(r.ticketPromedio)}
          detalle={r.descuentos > 0 ? `${formatearPrecio(r.descuentos)} en rebajas` : "Sin rebajas"}
        />
        <Cifra
          titulo="Tiempo para vender"
          valor={r.diasParaVender === null ? "—" : r.diasParaVender === 1 ? "1 día" : `${r.diasParaVender} días`}
          detalle="De publicada a vendida (mediana)"
        />
      </div>

      <Seccion titulo="Ingresos por mes · últimos 12 meses">
        <GraficaMeses datos={e.porMes} />
      </Seccion>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2">
        <Seccion titulo="Por canal de venta">
          <Barras filas={e.porCanal.map((c) => ({ clave: c.canal, nombre: nombresCanal[c.canal], ...c }))} />
        </Seccion>
        <Seccion titulo="Por categoría">
          <Barras filas={e.porCategoria.map((c) => ({ clave: c.slug, ...c }))} />
        </Seccion>
        <Seccion titulo="Por ferias">
          <Barras
            filas={e.porFeria.map((f) => ({ clave: f.id, detalle: fechaCorta.format(new Date(f.fecha)), ...f }))}
            vacio="Ninguna venta en feria en este periodo."
          />
        </Seccion>
        <Seccion titulo="Para quién">
          <Barras filas={e.porPublico.map((p) => ({ clave: p.publico, nombre: textoPublico(p.publico), ...p }))} />
        </Seccion>
      </div>

      <Seccion titulo="Inventario hoy">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Cifra titulo="Disponibles" valor={String(e.inventario.disponibles)} />
          <Cifra titulo="Valor en vitrina" valor={formatearPrecio(e.inventario.valorDisponible)} />
          <Cifra titulo="Reservadas" valor={String(e.inventario.reservadas)} />
          <Cifra titulo="Ocultas" valor={String(e.inventario.ocultas)} />
        </div>
      </Seccion>
    </div>
  );
}
