"use client";

import { useState, useTransition } from "react";
import { type ClientePresupuesto } from "@/lib/clientes-presupuesto";
import { guardarClienteAccion } from "./acciones";

const CAMPOS: { k: keyof Omit<ClientePresupuesto, "id">; texto: string; placeholder?: string; ancho?: boolean; tipo?: string }[] = [
  { k: "empresa", texto: "Señores (cliente)", placeholder: "LHG Navegación", ancho: true },
  { k: "atencion", texto: "At. (persona o embarcación)", placeholder: "Sr. Julio Cañiza · R/E Don Kasbergen" },
  { k: "ruc", texto: "RUC", placeholder: "80012345-6" },
  { k: "plazo_pago", texto: "Plazo de pago", placeholder: "30 días de fecha factura" },
  { k: "lugar_entrega", texto: "Lugar de entrega", placeholder: "Depósito Complejo Barrail" },
  { k: "contacto", texto: "Contacto (a quién se le manda)", placeholder: "Julio Cañiza" },
  { k: "telefono", texto: "WhatsApp (con código de país)", placeholder: "+595 981 123 456", tipo: "tel" },
  { k: "email", texto: "Mail", placeholder: "compras@empresa.com", tipo: "email", ancho: true },
  { k: "notas", texto: "Notas", ancho: true },
];

// Alta o edición de un cliente. Se usa en la lista de clientes y dentro de "Emitir presupuesto".
export function EditorCliente({
  inicial,
  onGuardado,
  onCancelar,
}: {
  inicial: ClientePresupuesto;
  onGuardado: (c: ClientePresupuesto) => void;
  onCancelar: () => void;
}) {
  const [c, setC] = useState(inicial);
  const [error, setError] = useState("");
  const [guardando, iniciar] = useTransition();

  function guardar() {
    setError("");
    iniciar(async () => {
      const r = await guardarClienteAccion(c);
      if ("error" in r) setError(r.error);
      else onGuardado(r.cliente);
    });
  }

  return (
    <div className="space-y-3 rounded-md border border-acento/40 bg-acento/5 p-4">
      <p className="subtitulo text-acento">{c.id ? `Editar cliente ${c.id}` : "Cliente nuevo"}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {CAMPOS.map((f) => (
          <div key={f.k} className={f.ancho ? "sm:col-span-2" : ""}>
            <label className="etiqueta" htmlFor={`cliente-${f.k}`}>
              {f.texto}
            </label>
            {f.k === "notas" ? (
              <textarea id={`cliente-${f.k}`} rows={2} value={c[f.k]} onChange={(e) => setC({ ...c, [f.k]: e.target.value })} className="campo" />
            ) : (
              <input
                id={`cliente-${f.k}`}
                type={f.tipo ?? "text"}
                value={c[f.k]}
                onChange={(e) => setC({ ...c, [f.k]: e.target.value })}
                placeholder={f.placeholder}
                className="campo"
              />
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={guardar} disabled={guardando} className="boton">
          {guardando ? "Guardando..." : c.id ? "Guardar cambios" : "Guardar cliente"}
        </button>
        <button type="button" onClick={onCancelar} disabled={guardando} className="boton-secundario">
          Cancelar
        </button>
        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>
    </div>
  );
}
