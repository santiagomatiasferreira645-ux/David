import { sinPrecios } from "@/lib/permisos";
import Link from "next/link";

// Página de inicio: solo los botones principales. En el celular van uno debajo del otro,
// en la compu van en fila, centrados en la página.
const MODULOS = [
  { href: "/buscar", texto: "Buscar", linea: "border-t-acento" },
  { href: "/repuestos", texto: "Repuestos", linea: "border-t-verde" },
  { href: "/servicios", texto: "Servicios", linea: "border-t-amarillo" },
  { href: "/stock", texto: "Stock", linea: "border-t-acento" },
  { href: "/presupuestos", texto: "Presupuestos", linea: "border-t-verde" },
  { href: "/catalogo", texto: "Catálogos", linea: "border-t-amarillo" },
];

export default function Inicio() {
  // Los usuarios sin precios no ven Presupuestos.
  const modulos = sinPrecios() ? MODULOS.filter((m) => m.href !== "/presupuestos") : MODULOS;
  return (
    <div className="flex min-h-[55vh] flex-col items-center justify-center gap-8 py-4">
      <h1 className="titulo text-center text-xl sm:text-2xl">¿Qué necesitás hacer?</h1>
      <nav className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-4">
        {modulos.map((m) => (
          <Link
            key={m.href}
            href={m.href}
            className={`tarjeta border-t-2 px-6 py-5 text-center font-mono text-lg font-semibold uppercase tracking-[0.14em] text-white transition hover:-translate-y-0.5 hover:text-acento active:scale-95 sm:min-w-[9.5rem] sm:px-5 sm:py-8 sm:text-base ${m.linea}`}
          >
            {m.texto}
          </Link>
        ))}
      </nav>
    </div>
  );
}
