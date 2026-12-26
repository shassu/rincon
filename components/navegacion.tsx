"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONOS = {
  grilla: <path d="M4 5h16v15H4zM4 10h16M8 3v4M16 3v4M10 10v10M15 10v10" />,
  canchas: <path d="M3 6h18v12H3zM12 4v16M7 6v12M17 6v12M7 12h10" />,
  socios: <path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 3.5a4 4 0 0 1 0 7M19 14.5a6 6 0 0 1 3 5.200V21" />,
  configuracion: <path d="M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500v5M8 14.500v5" />,
};

export type Seccion = { ruta: string; nombre: string; icono: keyof typeof ICONOS };

export function Navegacion({ secciones }: { secciones: Seccion[] }) {
  const actual = usePathname();
  return (
    <nav
      aria-label="Panel"
      className="fixed inset-x-0 bottom-0 z-10 flex bg-club px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:static lg:flex-col lg:gap-1 lg:p-0"
    >
      {secciones.map(({ ruta, nombre, icono }) => (
        <Link
          key={ruta}
          href={ruta}
          aria-current={actual.startsWith(ruta) ? "page" : undefined}
          className="flex flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-xs font-semibold text-sobre-club/80 transition hover:text-sobre-club aria-[current]:bg-acento aria-[current]:text-sobre-acento lg:flex-none lg:flex-row lg:gap-3 lg:px-4 lg:py-3 lg:text-[0.9375rem]"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            {ICONOS[icono]}
          </svg>
          {nombre}
        </Link>
      ))}
    </nav>
  );
}

export function Pestanas({ opciones }: { opciones: { ruta: string; nombre: string }[] }) {
  const actual = usePathname();
  return (
    <nav aria-label="Configuración" className="-mx-4 mb-6 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {opciones.map(({ ruta, nombre }, i) => (
        <Link
          key={ruta}
          href={ruta}
          aria-current={(i ? actual.startsWith(ruta) : actual === ruta) ? "page" : undefined}
          className="rounded-xl px-4 py-3 text-sm font-semibold whitespace-nowrap text-suave hover:text-tinta aria-[current]:bg-white aria-[current]:text-tinta aria-[current]:shadow-tarjeta"
        >
          {nombre}
        </Link>
      ))}
    </nav>
  );
}
