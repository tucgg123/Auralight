"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import {
  BadgePercent,
  BarChart3,
  CalendarDays,
  Clock,
  Gem,
  MoreHorizontal,
  Newspaper,
  Plus,
  Receipt,
  Tags,
  type LucideIcon,
} from "lucide-react";

interface Enlace {
  href: string;
  texto: string;
  icono: LucideIcon;
  exacto?: boolean;
  /** En el celular solo caben 5 botones: los que no van aquí quedan en «Más». */
  movil?: boolean;
}

const enlaces: Enlace[] = [
  { href: "/admin/piezas", texto: "Piezas", icono: Gem, exacto: true, movil: true },
  { href: "/admin/piezas/nueva", texto: "Nueva", icono: Plus, exacto: true, movil: true },
  { href: "/admin/reservas", texto: "Reservas", icono: Clock, movil: true },
  { href: "/admin/ventas", texto: "Ventas", icono: Receipt, movil: true },
  { href: "/admin/estadisticas", texto: "Estadísticas", icono: BarChart3 },
  { href: "/admin/promociones", texto: "Promos", icono: BadgePercent },
  { href: "/admin/publicaciones", texto: "Publicaciones", icono: Newspaper },
  { href: "/admin/categorias", texto: "Categorías", icono: Tags },
  { href: "/admin/ferias", texto: "Ferias", icono: CalendarDays },
];

function useActivo() {
  const ruta = usePathname();
  return (e: Enlace) =>
    e.exacto ? ruta === e.href || (e.href === "/admin/piezas" && /^\/admin\/piezas\/(?!nueva)/.test(ruta)) : ruta.startsWith(e.href);
}

/** Escritorio: enlaces en el encabezado. */
export function NavAdmin() {
  const activo = useActivo();
  return (
    <nav className="hidden items-center gap-5 lg:flex" aria-label="Panel">
      {enlaces.map((e) => (
        <Link
          key={e.href}
          href={e.href}
          className={clsx("text-sm transition hover:text-oro", activo(e) ? "text-oro" : "text-marfil/80")}
        >
          {e.texto}
        </Link>
      ))}
    </nav>
  );
}

const claseBotonMovil = (activo: boolean) =>
  clsx("flex flex-col items-center gap-1 py-2.5 text-[11px]", activo ? "text-oro" : "text-humo");

/**
 * Celular: barra fija abajo, a la mano del pulgar, con un botón «Más» para el resto.
 * Va fuera del encabezado: su backdrop-blur haría que "fixed" se posicione dentro de él.
 */
export function NavAdminMovil() {
  const activo = useActivo();
  const [abierto, setAbierto] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const principales = enlaces.filter((e) => e.movil);
  const resto = enlaces.filter((e) => !e.movil);

  // Se cierra al navegar o al tocar fuera.
  useEffect(() => {
    if (!abierto) return;
    const cerrar = (ev: PointerEvent) => {
      if (!menu.current?.contains(ev.target as Node)) setAbierto(false);
    };
    document.addEventListener("pointerdown", cerrar);
    return () => document.removeEventListener("pointerdown", cerrar);
  }, [abierto]);

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 grid border-t border-borde bg-noche/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      style={{ gridTemplateColumns: `repeat(${principales.length + 1}, minmax(0, 1fr))` }}
      aria-label="Panel móvil"
    >
      {principales.map((e) => (
        <Link key={e.href} href={e.href} className={claseBotonMovil(activo(e))}>
          <e.icono size={22} aria-hidden="true" />
          {e.texto}
        </Link>
      ))}
      <div ref={menu} className="relative">
        <button
          type="button"
          onClick={() => setAbierto((a) => !a)}
          aria-expanded={abierto}
          aria-controls="menu-mas"
          className={clsx(claseBotonMovil(abierto || resto.some(activo)), "w-full")}
        >
          <MoreHorizontal size={22} aria-hidden="true" />
          Más
        </button>
        {abierto && (
          <ul
            id="menu-mas"
            className="absolute bottom-full right-2 mb-2 w-48 overflow-hidden rounded-2xl border border-borde bg-carbon shadow-xl"
          >
            {resto.map((e) => (
              <li key={e.href}>
                <Link
                  href={e.href}
                  onClick={() => setAbierto(false)}
                  className={clsx(
                    "flex items-center gap-3 px-4 py-3 text-sm hover:bg-grafito",
                    activo(e) ? "text-oro" : "text-marfil/90",
                  )}
                >
                  <e.icono size={18} aria-hidden="true" />
                  {e.texto}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </nav>
  );
}
