import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { AccionesReserva } from "@/components/admin/AccionesReserva";
import { AvisosCelular } from "@/components/admin/AvisosCelular";
import { apiAdmin, ErrorApi, type EstadoAvisos, type EstadoReserva, type ReservaAdmin } from "@/lib/admin/api";
import { formatearHora, formatearPrecio } from "@/lib/formato";

export const metadata: Metadata = { title: "Reservas" };
export const dynamic = "force-dynamic";

const textoEstado: Record<EstadoReserva, string> = {
  ACTIVA: "Activa",
  CONFIRMADA: "Confirmada",
  VENCIDA: "Venció",
  CANCELADA: "Liberada",
  CONVERTIDA: "Vendida",
};

const fechaCorta = new Intl.DateTimeFormat("es-CO", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Bogota",
});

function tiempoRestante(iso: string, ahora: number) {
  const min = Math.max(0, Math.round((Date.parse(iso) - ahora) / 60_000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h} h ${min % 60} min` : `${Math.floor(h / 24)} d ${h % 24} h`;
}

function Miniatura({ r }: { r: ReservaAdmin }) {
  return r.producto.foto ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={r.producto.foto} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
  ) : (
    <div className="size-14 shrink-0 rounded-xl bg-grafito" aria-hidden="true" />
  );
}

export default async function Reservas() {
  const [{ vigentes, recientes }, avisos] = await Promise.all([
    apiAdmin<{ vigentes: ReservaAdmin[]; recientes: ReservaAdmin[] }>("/admin/reservas"),
    // Si la API es anterior a los avisos, la página se ve igual que antes.
    apiAdmin<EstadoAvisos>("/admin/avisos").catch((e: unknown) => {
      if (e instanceof ErrorApi) return null;
      throw e;
    }),
  ]);
  const ahora = Date.now();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl text-marfil">Reservas</h1>
        <p className="mt-1 text-sm text-humo">
          Cuando alguien toca «Lo quiero», la pieza queda apartada 30 minutos. Si te escribe, confírmala para que no
          venza mientras acuerdan la entrega.
        </p>
      </div>

      <AvisosCelular estado={avisos} />

      {vigentes.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-borde p-8 text-center text-sm text-humo">
          No hay piezas apartadas en este momento.
        </p>
      ) : (
        <ul className="space-y-3">
          {vigentes.map((r) => (
            <li key={r.id} className="rounded-2xl border border-borde bg-carbon/60 p-4">
              <div className="flex gap-3">
                <Miniatura r={r} />
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/piezas/${r.producto.id}`} className="block truncate text-marfil hover:text-oro">
                    <span className="font-mono text-xs text-humo">#{r.producto.codigo}</span> {r.producto.nombre}
                  </Link>
                  <p className="text-sm text-oro">{formatearPrecio(r.producto.precio)}</p>
                  <p className="mt-0.5 text-xs text-humo">
                    {r.expiraEn ? (
                      <>
                        Vence a las {formatearHora(r.expiraEn)} · quedan{" "}
                        <span className="text-marfil">{tiempoRestante(r.expiraEn, ahora)}</span>
                      </>
                    ) : (
                      <span className="text-pavo-claro">Confirmada · no vence</span>
                    )}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-start gap-2">
                <AccionesReserva reserva={r} />
                <Link href={`/admin/piezas/${r.producto.id}#venta`} className="ml-auto self-center text-sm text-oro hover:underline">
                  Registrar venta →
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}

      {recientes.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs uppercase tracking-[0.2em] text-pavo-claro">Últimos 7 días</h2>
          <ul className="divide-y divide-borde rounded-2xl border border-borde bg-carbon/60">
            {recientes.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/piezas/${r.producto.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-grafito/50">
                  <div className="min-w-0">
                    <p className="truncate text-marfil">
                      <span className="font-mono text-xs text-humo">#{r.producto.codigo}</span> {r.producto.nombre}
                    </p>
                    <p className="text-xs text-humo">Apartada el {fechaCorta.format(new Date(r.creadaEn))}</p>
                  </div>
                  <span
                    className={clsx(
                      "shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] uppercase tracking-wider",
                      r.estado === "CONVERTIDA" ? "border-oro/50 text-oro" : "border-borde text-humo",
                    )}
                  >
                    {textoEstado[r.estado]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
