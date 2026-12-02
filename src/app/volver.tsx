"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

// Botón VOLVER que aparece arriba de todas las páginas (menos el inicio y el login).
// Vuelve a la página anterior de la app. Si no hay una página anterior de la app
// (por ejemplo, la app instalada recién abierta o un link pegado), lleva al inicio.

const OCULTO_EN = ["/", "/login"];
const CLAVE = "volver-profundidad";

function leer(): number {
  try {
    return Number(sessionStorage.getItem(CLAVE)) || 0;
  } catch {
    return 0;
  }
}

function guardar(n: number) {
  try {
    sessionStorage.setItem(CLAVE, String(Math.max(0, n)));
  } catch {}
}

export function Volver() {
  const ruta = usePathname();
  const router = useRouter();
  const anterior = useRef<string | null>(null);
  const porAtras = useRef(false);

  // Cuenta cuántas páginas de la app hay detrás: suma al entrar a una página nueva y resta al ir hacia atrás.
  useEffect(() => {
    const alVolver = () => {
      porAtras.current = true;
    };
    window.addEventListener("popstate", alVolver);
    return () => window.removeEventListener("popstate", alVolver);
  }, []);

  useEffect(() => {
    if (anterior.current !== null && anterior.current !== ruta) {
      guardar(leer() + (porAtras.current ? -1 : 1));
    }
    porAtras.current = false;
    anterior.current = ruta;
  }, [ruta]);

  if (OCULTO_EN.includes(ruta)) return null;

  const volver = () => {
    const nav = (window as unknown as { navigation?: { canGoBack?: boolean } }).navigation;
    const hayAnterior = typeof nav?.canGoBack === "boolean" ? nav.canGoBack && leer() > 0 : leer() > 0;
    if (hayAnterior) router.back();
    else router.push("/");
  };

  return (
    <button
      type="button"
      onClick={volver}
      className="mb-4 inline-flex items-center gap-1.5 rounded-md border border-borde px-3 py-2 text-sm font-medium text-apagado transition hover:border-acento/40 hover:text-acento active:scale-95"
      aria-label="Volver a la página anterior"
    >
      <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M12.5 4.5 7 10l5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Volver
    </button>
  );
}
