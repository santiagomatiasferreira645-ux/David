"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Ya no hay solapas arriba: se entra a cada sección desde los botones de la página de inicio.
// En el encabezado queda solo el acceso a "Mi cuenta".
export function Menu() {
  const ruta = usePathname();
  const activo = ruta.startsWith("/cuenta");
  return (
    <Link
      href="/cuenta"
      title="Mi cuenta"
      aria-label="Mi cuenta"
      className={`order-2 flex items-center rounded-md px-2 py-1.5 transition sm:px-3 ${
        activo ? "bg-acento/10 text-acento ring-1 ring-inset ring-acento/30" : "text-apagado hover:text-texto"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
      </svg>
    </Link>
  );
}
