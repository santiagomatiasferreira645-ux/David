import Link from "next/link";
import { textoVinculos, todosLosProveedores, vinculosDeProveedores } from "@/lib/proveedores";
import { clienteServidor } from "@/lib/supabase/servidor";
import { ListaProveedores } from "./lista";

const POR_PAGINA = 300;
const FILTROS_DATOS = [
  { valor: null, texto: "todos" },
  { valor: "sin", texto: "sin precios ni presupuestos" },
  { valor: "con", texto: "con precios o presupuestos" },
] as const;

type Parametros = { q?: string; pais?: string; datos?: string; pagina?: string };

export default async function Proveedores({ searchParams }: { searchParams: Parametros }) {
  const supabase = clienteServidor();
  const q = searchParams.q?.trim().replace(/[%,()*]/g, "") || undefined;
  const pais = searchParams.pais?.trim() || undefined;
  const datos = searchParams.datos === "sin" || searchParams.datos === "con" ? searchParams.datos : null;

  const [todos, vinculos] = await Promise.all([todosLosProveedores(supabase, { q, pais }), vinculosDeProveedores(supabase)]);
  const filas = todos
    .map((p) => ({ p, vinculos: textoVinculos(vinculos.get(p.id)) }))
    .filter((x) => (datos === "sin" ? !x.vinculos : datos === "con" ? !!x.vinculos : true));

  const paginas = Math.max(1, Math.ceil(filas.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Number(searchParams.pagina) || 1));
  const visibles = filas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

  const enlace = (cambios: Partial<Record<keyof Parametros, string | null>>) => {
    const actual: Record<string, string | null | undefined> = { q, pais, datos, pagina: null, ...cambios };
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(actual)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/proveedores?${s}` : "/proveedores";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo">
          Proveedores <span className="font-mono text-base text-acento">{filas.length}</span>
        </h1>
        <div className="flex gap-2">
          <Link href="/proveedores/nuevo" className="boton">
            + Nuevo proveedor
          </Link>
        </div>
        <form className="flex w-full gap-2 sm:w-auto">
          {datos && <input type="hidden" name="datos" value={datos} />}
          <input name="q" defaultValue={q} placeholder="Empresa, marca o producto" className="campo min-w-0 flex-1 sm:w-56 sm:flex-none" />
          <input name="pais" defaultValue={pais} placeholder="País" className="campo w-24 sm:w-28" />
          <button className="boton-secundario">Filtrar</button>
        </form>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="subtitulo mr-1">Mostrar</span>
        {FILTROS_DATOS.map((f) => (
          <Link
            key={f.texto}
            href={enlace({ datos: f.valor })}
            className={`chip ${datos === f.valor ? "border-acento bg-acento/15 text-acento" : "border-borde text-apagado hover:text-texto"}`}
          >
            {f.texto}
          </Link>
        ))}
      </div>

      <ListaProveedores filas={visibles} />

      {filas.length === 0 && (
        <p className="tarjeta secundario">{q || pais || datos ? "No hay proveedores con ese filtro." : "Todavía no hay proveedores."}</p>
      )}
      {paginas > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
          {pagina > 1 && (
            <Link href={enlace({ pagina: String(pagina - 1) })} className="boton-secundario">
              Anterior
            </Link>
          )}
          <span className="secundario">
            Página {pagina} de {paginas}
          </span>
          {pagina < paginas && (
            <Link href={enlace({ pagina: String(pagina + 1) })} className="boton-secundario">
              Siguiente
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
