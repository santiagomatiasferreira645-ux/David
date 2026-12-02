"use client";

import { useMemo, useState } from "react";
import { clienteVacio, filtrarClientes, type ClientePresupuesto } from "@/lib/clientes-presupuesto";
import { EditorCliente } from "./editor";

export function ListaClientes({ iniciales }: { iniciales: ClientePresupuesto[] }) {
  const [clientes, setClientes] = useState(iniciales);
  const [q, setQ] = useState("");
  const [editando, setEditando] = useState<ClientePresupuesto | null>(null);
  const lista = useMemo(() => filtrarClientes(clientes, q, 5000), [clientes, q]);

  function guardado(c: ClientePresupuesto) {
    setClientes((cs) => [...cs.filter((x) => x.id !== c.id), c].sort((a, b) => a.empresa.localeCompare(b.empresa, "es")));
    setEditando(null);
  }

  return (
    <section className="tarjeta space-y-3 p-5 sm:p-6">
      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar cliente, persona o RUC..." className="campo" autoCapitalize="none" />
        <button type="button" onClick={() => setEditando(clienteVacio(q.trim()))} className="boton shrink-0">
          + Nuevo cliente
        </button>
      </div>
      {editando && !editando.id && <EditorCliente inicial={editando} onGuardado={guardado} onCancelar={() => setEditando(null)} />}
      <ul className="divide-y divide-borde/60">
        {lista.map((c) =>
          editando?.id === c.id ? (
            <li key={c.id} className="py-3">
              <EditorCliente inicial={c} onGuardado={guardado} onCancelar={() => setEditando(null)} />
            </li>
          ) : (
            <li key={c.id} className="flex items-start gap-3 py-3">
              <span className="w-14 shrink-0 font-mono text-xs text-apagado">{c.id}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-white">{c.empresa}</span>
                <span className="block text-xs secundario">
                  {[c.atencion && `At. ${c.atencion}`, c.plazo_pago, c.lugar_entrega].filter(Boolean).join(" · ") || "Sin datos de presupuesto"}
                </span>
                {(c.contacto || c.telefono || c.email) && (
                  <span className="block text-xs text-apagado">{[c.contacto, c.telefono, c.email].filter(Boolean).join(" · ")}</span>
                )}
              </span>
              <button type="button" className="enlace shrink-0 text-sm" onClick={() => setEditando(c)}>
                Editar
              </button>
            </li>
          ),
        )}
        {lista.length === 0 && <li className="py-3 text-sm secundario">{clientes.length ? "Ningún cliente coincide." : "Todavía no hay clientes. Cargá el primero."}</li>}
      </ul>
    </section>
  );
}
