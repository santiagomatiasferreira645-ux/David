import Link from "next/link";
import { clienteServidor } from "@/lib/supabase/servidor";
import { ESTADOS_BUSQUEDA, type Busqueda } from "@/lib/tipos";
import { FilaBusqueda } from "./fila";

export default async function Historial({ searchParams }: { searchParams: { q?: string; estado?: string } }) {
  let consulta = clienteServidor().from("busquedas").select("*").order("creado_en", { ascending: false }).limit(200);
  const q = searchParams.q?.trim();
  if (q) consulta = consulta.or(`pn.ilike.%${q.replace(/[%,()*]/g, "")}%,cliente.ilike.%${q.replace(/[%,()*]/g, "")}%`);
  const estado = (ESTADOS_BUSQUEDA as readonly string[]).includes(searchParams.estado ?? "") ? searchParams.estado! : null;
  if (estado) consulta = consulta.eq("estado", estado);
  const { data } = await consulta;
  const busquedas = (data ?? []) as Busqueda[];

  const enlace = (e: string | null) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (e) p.set("estado", e);
    const s = p.toString();
    return s ? `/historial?${s}` : "/historial";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo">Historial de búsquedas</h1>
        <form className="flex flex-wrap gap-2">
          {estado && <input type="hidden" name="estado" value={estado} />}
          <input name="q" defaultValue={q} placeholder="Filtrar por PN o cliente" className="campo w-64" />
        </form>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="subtitulo mr-1">Estado</span>
        {[null, ...ESTADOS_BUSQUEDA].map((e) => (
          <Link
            key={e ?? "todas"}
            href={enlace(e)}
            className={`chip ${estado === e ? "border-acento bg-acento/15 text-acento" : "border-borde text-apagado hover:text-texto"}`}
          >
            {e ?? "todas"}
          </Link>
        ))}
      </div>
      <div className="tarjeta overflow-x-auto p-0">
        <table className="tabla">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>PN</th>
              <th>Marca</th>
              <th>Cant.</th>
              <th>Cliente</th>
              <th>Estado</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {busquedas.map((b) => (
              <FilaBusqueda key={b.id} b={b} />
            ))}
          </tbody>
        </table>
        {busquedas.length === 0 && (
          <p className="p-4 secundario">{q || estado ? "No hay búsquedas con ese filtro." : "Todavía no hay búsquedas."}</p>
        )}
      </div>
    </div>
  );
}
