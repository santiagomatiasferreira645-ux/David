import Link from "next/link";
import { notFound } from "next/navigation";
import { clienteServidor } from "@/lib/supabase/servidor";
import type { Proveedor } from "@/lib/tipos";
import { guardarProveedor } from "../../acciones";

const IDIOMAS = ["Español", "Inglés", "Portugués"];

export default async function EditarProveedor({ params, searchParams }: { params: { id: string }; searchParams: { error?: string } }) {
  const { data } = await clienteServidor().from("proveedores").select("*").eq("id", params.id).maybeSingle();
  if (!data) notFound();
  const p = data as Proveedor;
  const idiomas = p.idioma && !IDIOMAS.includes(p.idioma) ? [...IDIOMAS, p.idioma] : IDIOMAS;

  return (
    <form action={guardarProveedor} className="tarjeta space-y-5 p-5 sm:p-6">
      <input type="hidden" name="id" value={p.id} />
      <div>
        <p className="subtitulo text-amarillo">Editar proveedor · {p.id}</p>
        <h1 className="titulo mt-1">{p.empresa}</h1>
      </div>
      {searchParams.error && <p className="text-sm text-red-400">No se pudo guardar: {searchParams.error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Campo nombre="empresa" texto="Empresa" valor={p.empresa} requerido />
        </div>
        <Campo nombre="pais" texto="País" valor={p.pais} />
        <Campo nombre="ciudad" texto="Ciudad" valor={p.ciudad} />
        <Campo nombre="marcas" texto="Marcas (separadas por coma)" valor={p.marcas} ejemplo="EMD, CAT" />
        <Campo nombre="tipo" texto="Tipo" valor={p.tipo} ejemplo="Distribuidor, fabricante, taller..." />
        <Campo nombre="web" texto="Web" valor={p.web} />
        <div>
          <label className="etiqueta" htmlFor="idioma">Idioma</label>
          <select id="idioma" name="idioma" className="campo" defaultValue={p.idioma ?? ""}>
            <option value="">—</option>
            {idiomas.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <Campo nombre="productos" texto="Productos" valor={p.productos} />
        </div>
      </div>
      <div>
        <label className="etiqueta" htmlFor="notas">Notas</label>
        <textarea id="notas" name="notas" rows={3} className="campo" defaultValue={p.notas ?? ""} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="boton">Guardar cambios</button>
        <Link href={`/proveedores/${p.id}`} className="boton-secundario">
          Cancelar
        </Link>
      </div>
    </form>
  );
}

function Campo(p: { nombre: string; texto: string; valor: string | null; ejemplo?: string; requerido?: boolean }) {
  return (
    <div>
      <label className="etiqueta" htmlFor={p.nombre}>{p.texto}</label>
      <input id={p.nombre} name={p.nombre} defaultValue={p.valor ?? ""} placeholder={p.ejemplo} required={p.requerido} className="campo" />
    </div>
  );
}
