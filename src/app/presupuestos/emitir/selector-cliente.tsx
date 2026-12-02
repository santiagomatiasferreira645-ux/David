"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { clienteVacio, filtrarClientes, sinTildes, type ClientePresupuesto } from "@/lib/clientes-presupuesto";
import { EditorCliente } from "../clientes/editor";

type Props = {
  clientes: ClientePresupuesto[];
  anteriores: string[]; // nombres de presupuestos viejos que no están en la base
  falta?: string; // aviso si la tabla de clientes todavía no está lista
  valor: string;
  clienteId: string | null;
  onEscribir: (texto: string) => void;
  onElegir: (c: ClientePresupuesto) => void;
  datosActuales: () => Partial<ClientePresupuesto>; // lo que está escrito en el presupuesto, para guardarlo como cliente
  onEditar?: (editando: boolean) => void; // para que el formulario le dé todo el ancho mientras se edita
};

// "Señores (cliente)": se escribe para filtrar y se elige de la lista; al elegir se completan sus datos.
export function SelectorCliente({ clientes: iniciales, anteriores, falta, valor, clienteId, onEscribir, onElegir, datosActuales, onEditar }: Props) {
  const [clientes, setClientes] = useState(iniciales);
  const [abierto, setAbierto] = useState(false);
  const [marcado, setMarcado] = useState(0);
  const [editando, setEditandoEstado] = useState<ClientePresupuesto | null>(null);
  const setEditando = (c: ClientePresupuesto | null) => {
    setEditandoEstado(c);
    onEditar?.(!!c);
  };
  const caja = useRef<HTMLDivElement>(null);
  const elegido = clientes.find((c) => c.id === clienteId) ?? null;

  const opciones = useMemo(() => filtrarClientes(clientes, elegido && elegido.empresa === valor ? "" : valor, 60), [clientes, valor, elegido]);
  const viejos = useMemo(() => {
    const q = sinTildes(valor);
    const enBase = new Set(clientes.map((c) => sinTildes(c.empresa)));
    return anteriores.filter((n) => !enBase.has(sinTildes(n)) && (!q || sinTildes(n).includes(q))).slice(0, 8);
  }, [anteriores, clientes, valor]);
  const total = opciones.length + viejos.length;

  useEffect(() => {
    const cerrar = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", cerrar);
    return () => document.removeEventListener("mousedown", cerrar);
  }, []);

  function elegir(i: number) {
    if (i < opciones.length) onElegir(opciones[i]);
    else if (viejos[i - opciones.length]) onEscribir(viejos[i - opciones.length]);
    setAbierto(false);
  }

  function teclas(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setAbierto(true);
      setMarcado((m) => Math.min(m + 1, total - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setMarcado((m) => Math.max(m - 1, 0));
    } else if (e.key === "Enter" && abierto && total) {
      e.preventDefault();
      elegir(marcado);
    } else if (e.key === "Escape") setAbierto(false);
  }

  function guardado(c: ClientePresupuesto) {
    setClientes((cs) => [...cs.filter((x) => x.id !== c.id), c].sort((a, b) => a.empresa.localeCompare(b.empresa, "es")));
    setEditando(null);
    onElegir(c);
  }

  return (
    <div ref={caja} className="relative">
      <label className="etiqueta" htmlFor="cliente">
        Señores (cliente)
      </label>
      <div className="relative">
        <input
          id="cliente"
          role="combobox"
          aria-expanded={abierto}
          aria-controls="cliente-opciones"
          autoComplete="off"
          value={valor}
          onChange={(e) => {
            onEscribir(e.target.value);
            setAbierto(true);
            setMarcado(0);
          }}
          onFocus={() => setAbierto(true)}
          onKeyDown={teclas}
          placeholder={clientes.length ? "Escribí para buscar o elegí de la lista" : "LHG Navegación"}
          className="campo pr-9"
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label="Ver clientes"
          onClick={() => setAbierto((a) => !a)}
          className="absolute inset-y-0 right-0 px-3 text-apagado hover:text-white"
        >
          ▾
        </button>
      </div>

      {abierto && total > 0 && (
        <ul id="cliente-opciones" role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border border-borde bg-fondo py-1 shadow-xl">
          {opciones.map((c, i) => (
            <li
              key={c.id}
              role="option"
              aria-selected={marcado === i}
              onMouseDown={(e) => {
                e.preventDefault();
                elegir(i);
              }}
              onMouseEnter={() => setMarcado(i)}
              className={`cursor-pointer px-3 py-2 ${marcado === i ? "bg-acento/15" : ""}`}
            >
              <span className="block text-white">{c.empresa}</span>
              <span className="block truncate text-xs secundario">
                {[c.atencion && `At. ${c.atencion}`, c.plazo_pago, c.lugar_entrega].filter(Boolean).join(" · ") || c.id}
              </span>
            </li>
          ))}
          {viejos.length > 0 && <li className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-apagado">De presupuestos anteriores (sin ficha)</li>}
          {viejos.map((n, j) => (
            <li
              key={n}
              role="option"
              aria-selected={marcado === opciones.length + j}
              onMouseDown={(e) => {
                e.preventDefault();
                elegir(opciones.length + j);
              }}
              onMouseEnter={() => setMarcado(opciones.length + j)}
              className={`cursor-pointer px-3 py-1.5 text-sm secundario ${marcado === opciones.length + j ? "bg-acento/15" : ""}`}
            >
              {n}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {falta ? (
          <span className="text-amber-300">{falta}</span>
        ) : elegido ? (
          <>
            <span className="text-emerald-300">✓ Cliente {elegido.id}: datos completados</span>
            <button type="button" className="enlace" onClick={() => setEditando(elegido)}>
              Editar cliente
            </button>
          </>
        ) : (
          valor.trim() && (
            <button type="button" className="enlace" onClick={() => setEditando({ ...clienteVacio(valor.trim()), ...datosActuales(), id: "" })}>
              + Guardar como cliente nuevo
            </button>
          )
        )}
      </div>

      {editando && (
        <div className="mt-3">
          <EditorCliente key={editando.id || "nuevo"} inicial={editando} onGuardado={guardado} onCancelar={() => setEditando(null)} />
        </div>
      )}
    </div>
  );
}
