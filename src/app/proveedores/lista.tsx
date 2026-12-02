"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { Proveedor } from "@/lib/tipos";
import { borrarProveedores, type ResultadoBorrado } from "./acciones";

type Fila = { p: Proveedor; vinculos: string };

export function ListaProveedores({ filas }: { filas: Fila[] }) {
  const [elegidos, setElegidos] = useState<Set<string>>(new Set());
  const [resultado, setResultado] = useState<ResultadoBorrado | null>(null);
  const [borrando, empezar] = useTransition();

  const borrables = filas.filter((f) => !f.vinculos);
  const visiblesElegidos = borrables.filter((f) => elegidos.has(f.p.id));
  const todosElegidos = borrables.length > 0 && visiblesElegidos.length === borrables.length;

  const alternar = (id: string) =>
    setElegidos((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });

  const borrar = (ids: string[], pregunta: string) => {
    if (ids.length === 0 || !confirm(pregunta)) return;
    setResultado(null);
    empezar(async () => {
      const r = await borrarProveedores(ids);
      setResultado(r);
      setElegidos((prev) => {
        const s = new Set(prev);
        ids.forEach((id) => s.delete(id));
        return s;
      });
    });
  };

  if (filas.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="tarjeta flex flex-wrap items-center gap-3 py-2.5 text-sm">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={todosElegidos}
            disabled={borrables.length === 0}
            onChange={() => setElegidos(todosElegidos ? new Set() : new Set(borrables.map((f) => f.p.id)))}
          />
          Elegir todos los de esta página
        </label>
        <span className="secundario">{visiblesElegidos.length > 0 ? `${visiblesElegidos.length} elegidos` : "Marcá los que no son proveedores para borrarlos juntos."}</span>
        <button
          type="button"
          disabled={visiblesElegidos.length === 0 || borrando}
          className="boton-secundario ml-auto px-3 py-1 text-xs text-red-300 hover:border-red-400/60 hover:text-red-300 disabled:opacity-40"
          onClick={() =>
            borrar(
              visiblesElegidos.map((f) => f.p.id),
              `¿Borrar ${visiblesElegidos.length} ${visiblesElegidos.length === 1 ? "proveedor" : "proveedores"} y sus contactos? No se puede deshacer.`,
            )
          }
        >
          {borrando ? "Borrando…" : `Borrar elegidos${visiblesElegidos.length ? ` (${visiblesElegidos.length})` : ""}`}
        </button>
      </div>

      {resultado && (
        <div className={`tarjeta space-y-1 text-sm ${resultado.error ? "border-red-400/60" : "border-emerald-400/40"}`}>
          {resultado.borrados > 0 && (
            <p className="text-emerald-300">
              Listo: {resultado.borrados === 1 ? "se borró 1 proveedor" : `se borraron ${resultado.borrados} proveedores`}.
            </p>
          )}
          {resultado.bloqueados.length > 0 && (
            <div className="text-amber-300">
              <p>No se borraron estos, porque tienen datos cargados que quedarían sin proveedor:</p>
              <ul className="ml-4 list-disc">
                {resultado.bloqueados.map((b) => (
                  <li key={b.id}>
                    {b.empresa}: {b.motivo}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {resultado.error && <p className="text-red-400">Hubo un problema al borrar: {resultado.error}</p>}
        </div>
      )}

      <ul className="grid gap-3 sm:grid-cols-2">
        {filas.map(({ p, vinculos }) => {
          const elegido = elegidos.has(p.id);
          return (
            <li key={p.id} className={`tarjeta flex gap-3 transition hover:border-acento/40 ${elegido ? "border-red-400/50 bg-red-500/5" : ""}`}>
              <input
                type="checkbox"
                aria-label={`Elegir ${p.empresa}`}
                className="mt-1 h-4 w-4 shrink-0"
                checked={elegido}
                disabled={!!vinculos}
                title={vinculos ? `No se puede borrar: ${vinculos}` : undefined}
                onChange={() => alternar(p.id)}
              />
              <div className="min-w-0 flex-1">
                <Link href={`/proveedores/${p.id}`} className="font-semibold text-white hover:text-acento">
                  {p.empresa}
                </Link>
                <p className="mt-0.5 font-mono text-xs secundario">{[p.pais, p.tipo, p.marcas].filter(Boolean).join(" · ")}</p>
                {p.productos && <p className="mt-2 line-clamp-2 text-sm text-slate-300">{p.productos}</p>}
                {vinculos && <p className="mt-1 text-xs text-emerald-300/90">Tiene {vinculos}</p>}
                <div className="mt-2 flex gap-1">
                  <Link href={`/proveedores/${p.id}/editar`} className="boton-secundario px-2 py-1 text-xs">
                    Editar
                  </Link>
                  {!vinculos && (
                    <button
                      type="button"
                      disabled={borrando}
                      className="boton-secundario px-2 py-1 text-xs text-red-300 hover:border-red-400/60 hover:text-red-300"
                      onClick={() => borrar([p.id], `¿Borrar a ${p.empresa} y sus contactos? No se puede deshacer.`)}
                    >
                      Borrar
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
