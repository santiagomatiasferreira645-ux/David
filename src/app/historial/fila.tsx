"use client";

import Link from "next/link";
import { useState } from "react";
import type { Busqueda } from "@/lib/tipos";
import { ESTADOS_BUSQUEDA } from "@/lib/tipos";
import { Estado } from "../insignias";
import { borrarBusqueda, guardarBusqueda } from "./acciones";

export function FilaBusqueda({ b }: { b: Busqueda }) {
  const [editando, setEditando] = useState(false);
  const fecha = <td className="whitespace-nowrap font-mono text-xs secundario">{b.creado_en.slice(0, 10)}</td>;

  if (!editando) {
    return (
      <tr>
        {fecha}
        <td>
          <Link href={`/buscar?id=${b.id}`} className="pn enlace">
            {b.pn}
          </Link>
        </td>
        <td>{b.marca}</td>
        <td className="font-mono">{b.cantidad}</td>
        <td>{b.cliente}</td>
        <td>
          <Estado estado={b.estado} />
        </td>
        <td className="whitespace-nowrap text-right">
          <div className="flex justify-end gap-1">
            <button type="button" className="boton-secundario px-2 py-1 text-xs" onClick={() => setEditando(true)}>
              Editar
            </button>
            <form
              action={borrarBusqueda}
              onSubmit={(e) => {
                if (!confirm(`¿Borrar la búsqueda de ${b.pn}${b.cliente ? ` (${b.cliente})` : ""}? No se puede deshacer.`)) e.preventDefault();
              }}
            >
              <input type="hidden" name="id" value={b.id} />
              <button className="boton-secundario px-2 py-1 text-xs text-red-300 hover:border-red-400/60 hover:text-red-300">Borrar</button>
            </form>
          </div>
        </td>
      </tr>
    );
  }

  const f = `editar-${b.id}`;
  return (
    <tr className="bg-panel2/60">
      {fecha}
      <td>
        <input form={f} name="pn" required defaultValue={b.pn} className="campo-pn min-w-32 py-1 text-sm" />
      </td>
      <td>
        <input form={f} name="marca" defaultValue={b.marca ?? ""} className="campo min-w-24 py-1 text-sm" />
      </td>
      <td>
        <input form={f} name="cantidad" inputMode="decimal" defaultValue={b.cantidad ?? ""} className="campo w-16 py-1 text-sm" />
      </td>
      <td>
        <input form={f} name="cliente" defaultValue={b.cliente ?? ""} className="campo min-w-40 py-1 text-sm" />
      </td>
      <td>
        <select form={f} name="estado" defaultValue={b.estado} className="campo w-auto py-1 text-sm">
          {ESTADOS_BUSQUEDA.map((e) => (
            <option key={e} value={e}>
              {e}
            </option>
          ))}
        </select>
      </td>
      <td className="whitespace-nowrap text-right">
        <form
          id={f}
          action={async (form) => {
            await guardarBusqueda(form);
            setEditando(false);
          }}
          className="flex justify-end gap-1"
        >
          <input type="hidden" name="id" value={b.id} />
          <button className="boton px-2 py-1 text-xs">Guardar</button>
          <button type="button" className="boton-secundario px-2 py-1 text-xs" onClick={() => setEditando(false)}>
            Cancelar
          </button>
        </form>
      </td>
    </tr>
  );
}
