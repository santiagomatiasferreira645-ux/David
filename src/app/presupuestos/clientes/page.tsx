import Link from "next/link";
import { leerClientes } from "@/lib/clientes-presupuesto-datos";
import { ListaClientes } from "./lista";

// Clientes de los presupuestos: lo que se completa solo al elegirlos en "Emitir presupuesto".
export default async function Clientes() {
  const { clientes, falta } = await leerClientes();
  return (
    <div className="space-y-4">
      <section className="tarjeta p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="subtitulo text-amarillo">Presupuestos · {clientes.length} clientes</p>
            <h1 className="titulo mt-1">Clientes</h1>
            <p className="mt-1 text-sm secundario">Al emitir un presupuesto, elegís el cliente y se completan At., plazo de pago, lugar de entrega y a quién mandarlo.</p>
          </div>
          <Link href="/presupuestos" className="enlace text-sm">
            ← Volver
          </Link>
        </div>
        {falta && <p className="mt-3 text-sm text-amber-300">{falta}</p>}
      </section>
      {!falta && <ListaClientes iniciales={clientes} />}
    </div>
  );
}
