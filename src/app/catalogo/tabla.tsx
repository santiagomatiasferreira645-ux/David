import { Suspense } from "react";
import Link from "next/link";
import { linkPagina, type FilaCatalogo } from "@/lib/catalogo";
import { textosDeFilas, traducciones } from "@/lib/catalogo-traduccion";

// Filas del catálogo: PN, descripción tal como figura en el manual (y abajo su traducción al español), lista de partes y link a la página.
// La tabla aparece enseguida; la traducción se suma cuando está lista (la primera vez la pide a la IA, después sale de la base).
export function TablaCatalogo({ filas }: { filas: FilaCatalogo[] }) {
  return (
    <Suspense fallback={<Filas filas={filas} />}>
      <FilasTraducidas filas={filas} />
    </Suspense>
  );
}

async function FilasTraducidas({ filas }: { filas: FilaCatalogo[] }) {
  return <Filas filas={filas} es={await traducciones(textosDeFilas(filas))} />;
}

function Filas({ filas, es }: { filas: FilaCatalogo[]; es?: Map<string, string> }) {
  return (
    <ul className="divide-y divide-borde/60">
      {filas.map((f) => {
        const descripcionEs = f.descripcion && es?.get(f.descripcion.trim());
        const tituloEs = f.titulo && es?.get(f.titulo.trim());
        return (
          <li key={f.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 py-2.5">
            <span className="pn w-24 shrink-0 font-semibold text-white">{f.pn}</span>
            <div className="min-w-0 flex-1 basis-56">
              <p className="text-sm text-slate-200">{f.descripcion || <span className="secundario">Sin descripción en el catálogo</span>}</p>
              <p className="mt-0.5 font-mono text-xs secundario">
                {[f.catalogo, f.lista && `P.L. ${f.lista}`, f.titulo].filter(Boolean).join(" · ")}
              </p>
              {(descripcionEs || tituloEs) && (
                <div className="mt-1.5 border-l-2 border-verde/50 pl-2" lang="es">
                  {descripcionEs && <p className="text-sm text-verde">{descripcionEs}</p>}
                  {tituloEs && <p className="mt-0.5 text-xs text-verde/75">{tituloEs}</p>}
                </div>
              )}
              {f.nota && <p className="mt-0.5 text-xs text-amber-300/90">{f.nota}</p>}
            </div>
            <Link href={linkPagina(f)} className="chip border-acento/40 bg-acento/10 py-1.5 text-acento">
              Ver pág. {f.pagina}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
