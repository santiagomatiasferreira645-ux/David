"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { normalizarPn } from "@/lib/pn";
import {
  aNumero,
  leerPegado,
  LEYENDA_IVA,
  llevaDetalle,
  llevaTabla,
  MEMBRETES,
  MODELOS,
  numeroSiguiente,
  PLAZOS_PAGO,
  precioUsd,
  tituloDetalle,
  totales,
  valorizado,
  type Membrete,
  type Modelo,
  type PresupuestoEmitido,
} from "@/lib/presupuesto-emitido";
import { type ClientePresupuesto } from "@/lib/clientes-presupuesto";
import { buscarDescripciones, guardarPresupuesto } from "./acciones";
import { EnviarPresupuesto } from "./enviar";
import { SelectorCliente } from "./selector-cliente";

// En el formulario los números se editan como texto (para aceptar "12,5" o "1.234,50") y se convierten al guardar.
type FilaUi = { clave: number; pn: string; descripcion: string; cantidad: string; precio: string };
// Estado de la búsqueda de la descripción en los catálogos, por renglón.
type EstadoCatalogo = "buscando" | "no-esta";
type DetalleUi = { clave: number; descripcion: string; precio: string };

let contador = 0;
const clave = () => ++contador;
const aTexto = (n: number | null | undefined) => (n == null ? "" : String(n).replace(".", ","));
const filaVacia = (): FilaUi => ({ clave: clave(), pn: "", descripcion: "", cantidad: "1", precio: "" });
const detalleVacio = (): DetalleUi => ({ clave: clave(), descripcion: "", precio: "" });

// Plazo guardado ("45 días de fecha factura") → opción de la lista + aclaración.
const separarPlazo = (plazo: string) => {
  const base = PLAZOS_PAGO.find((x) => plazo.startsWith(x)) ?? PLAZOS_PAGO[0];
  return { base, extra: plazo.startsWith(base) ? plazo.slice(base.length).trim() : plazo.trim() };
};

type Props = {
  inicial: PresupuestoEmitido;
  usados: Record<Membrete, string[]>; // números ya usados por cada empresa
  clientes: ClientePresupuesto[];
  anteriores: string[];
  faltaClientes?: string;
};

export function FormularioEmitir({ inicial, usados, clientes, anteriores, faltaClientes }: Props) {
  const sugerido = (m: Membrete, fecha: string) => numeroSiguiente(usados[m], m, fecha);
  const router = useRouter();
  const [p, setP] = useState(() => ({ ...inicial }));
  const [filas, setFilas] = useState<FilaUi[]>(() =>
    inicial.renglones.length
      ? inicial.renglones.map((r) => ({ clave: clave(), pn: r.pn, descripcion: r.descripcion, cantidad: aTexto(r.cantidad), precio: aTexto(r.precio) }))
      : [filaVacia()],
  );
  const [detalles, setDetalles] = useState<DetalleUi[]>(() =>
    inicial.detalles.length ? inicial.detalles.map((d) => ({ clave: clave(), descripcion: d.descripcion, precio: aTexto(d.precio) })) : [detalleVacio()],
  );
  const [entrega, setEntrega] = useState(aTexto(inicial.entrega_dias));
  const [oferta, setOferta] = useState(aTexto(inicial.oferta_dias));
  const [pago, setPago] = useState<string>(() => separarPlazo(inicial.plazo_pago).base);
  const [pagoExtra, setPagoExtra] = useState(() => separarPlazo(inicial.plazo_pago).extra);
  const elegidoInicial = clientes.find((c) => c.id === inicial.cliente_id);
  const [envio, setEnvio] = useState({ contacto: elegidoInicial?.contacto ?? "", telefono: elegidoInicial?.telefono ?? "", email: elegidoInicial?.email ?? "" });
  const [clienteAncho, setClienteAncho] = useState(false);
  const [guardando, iniciar] = useTransition();
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [cambios, setCambios] = useState(false);
  const [viendo, setViendo] = useState(false);
  const [catalogo, setCatalogo] = useState<Record<number, EstadoCatalogo>>({});
  const conocidas = useRef(new Map<string, string | null>()); // PN normalizado -> descripción (null: no está)
  const esperas = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const timers = esperas.current;
    return () => timers.forEach(clearTimeout);
  }, []);
  // Al abrir un presupuesto guardado, completa los renglones que quedaron con PN pero sin descripción.
  useEffect(() => {
    completarDescripciones(filas.filter((f) => f.pn.trim() && !f.descripcion.trim()).map((f) => ({ clave: f.clave, pn: f.pn })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Trae la descripción de los catálogos para los renglones que todavía no la tienen.
  // Nunca pisa lo que el usuario ya escribió: solo completa si la descripción sigue vacía y el PN no cambió.
  async function completarDescripciones(pedidos: { clave: number; pn: string }[]) {
    const validos = pedidos.filter((x) => normalizarPn(x.pn).length >= 3);
    if (!validos.length) return;
    const faltan = Array.from(new Set(validos.map((x) => normalizarPn(x.pn)).filter((n) => !conocidas.current.has(n))));
    const marcar = (claves: number[], estado: EstadoCatalogo | null) =>
      setCatalogo((c) => {
        const n = { ...c };
        for (const k of claves) {
          if (estado) n[k] = estado;
          else delete n[k];
        }
        return n;
      });
    if (faltan.length) {
      marcar(validos.map((x) => x.clave), "buscando");
      try {
        const r = await buscarDescripciones(faltan);
        for (const n of faltan) conocidas.current.set(n, r[n] ?? null);
      } catch {
        marcar(validos.map((x) => x.clave), null);
        return;
      }
    }
    setFilas((fs) =>
      fs.map((f) => {
        const pedido = validos.find((x) => x.clave === f.clave);
        if (!pedido || normalizarPn(f.pn) !== normalizarPn(pedido.pn) || f.descripcion.trim()) return f;
        const d = conocidas.current.get(normalizarPn(f.pn));
        return d ? { ...f, descripcion: d } : f;
      }),
    );
    if (validos.some((x) => conocidas.current.get(normalizarPn(x.pn)))) setCambios(true);
    setCatalogo((c) => {
      const n = { ...c };
      for (const x of validos) {
        if (conocidas.current.get(normalizarPn(x.pn))) delete n[x.clave];
        else n[x.clave] = "no-esta";
      }
      return n;
    });
  }

  // Al escribir un PN, busca la descripción cuando se deja de tipear un momento.
  function programarBusqueda(k: number, pn: string) {
    const t = esperas.current.get(k);
    if (t) clearTimeout(t);
    setCatalogo((c) => {
      if (!(k in c)) return c;
      const n = { ...c };
      delete n[k];
      return n;
    });
    esperas.current.set(
      k,
      setTimeout(() => {
        esperas.current.delete(k);
        completarDescripciones([{ clave: k, pn }]);
      }, 600),
    );
  }

  const cambiar = <K extends keyof PresupuestoEmitido>(k: K, v: PresupuestoEmitido[K]) => {
    setP((x) => ({ ...x, [k]: v }));
    setCambios(true);
  };

  const datos = (): PresupuestoEmitido => ({
    ...p,
    renglones: filas.map((f) => ({ pn: f.pn, descripcion: f.descripcion, cantidad: aNumero(f.cantidad), precio: aNumero(f.precio) })),
    detalles: detalles.map((d) => ({ descripcion: d.descripcion, precio: aNumero(d.precio) })),
    entrega_dias: aNumero(entrega),
    oferta_dias: aNumero(oferta),
    plazo_pago: [pago, pagoExtra.trim()].filter(Boolean).join(" "),
  });
  const t = useMemo(
    () =>
      totales({
        modelo: p.modelo,
        renglones: filas.map((f) => ({ pn: f.pn, descripcion: f.descripcion, cantidad: aNumero(f.cantidad), precio: aNumero(f.precio) })),
        detalles: detalles.map((d) => ({ descripcion: d.descripcion, precio: aNumero(d.precio) })),
      }),
    [p.modelo, filas, detalles],
  );

  // Al cambiar de empresa o de fecha, el número sugerido pasa al de esa empresa y ese año (si no se escribió otro).
  // Cada empresa lleva su serie; desde 2027 es "0001-27" y vuelve a empezar cada año.
  function cambiarNumeracion(cambio: { membrete?: Membrete; fecha?: string }) {
    setP((x) => {
      const y = { ...x, ...cambio };
      const escritoAMano = !!x.numero && x.numero !== sugerido(x.membrete, x.fecha);
      return { ...y, numero: !x.id && !escritoAMano ? sugerido(y.membrete, y.fecha) : x.numero };
    });
    setCambios(true);
  }
  const elegirMembrete = (m: Membrete) => cambiarNumeracion({ membrete: m });

  // Al elegir un cliente de la base se completan sus datos (lo que tenga cargado; lo demás queda como estaba).
  function elegirCliente(c: ClientePresupuesto) {
    setP((x) => ({
      ...x,
      cliente: c.empresa,
      cliente_id: c.id,
      atencion: c.atencion || x.atencion,
      lugar_entrega: c.lugar_entrega || x.lugar_entrega,
    }));
    if (c.plazo_pago) {
      const s = separarPlazo(c.plazo_pago);
      setPago(s.base);
      setPagoExtra(s.extra);
    }
    setEnvio({ contacto: c.contacto, telefono: c.telefono, email: c.email });
    setCambios(true);
  }

  const cambiarFila = (k: number, campo: keyof Omit<FilaUi, "clave">, v: string) => {
    setFilas((fs) => fs.map((f) => (f.clave === k ? { ...f, [campo]: v } : f)));
    setCambios(true);
    if (campo === "pn") programarBusqueda(k, v);
  };
  // Pegar varias filas copiadas de Excel en el PN: se reparten en renglones.
  function pegar(k: number, e: React.ClipboardEvent<HTMLInputElement>) {
    const texto = e.clipboardData.getData("text");
    if (!/[\t\n]/.test(texto.trim())) return;
    e.preventDefault();
    const leidas = leerPegado(texto).map((r) => ({
      clave: clave(),
      pn: r.pn,
      descripcion: r.descripcion,
      cantidad: aTexto(r.cantidad ?? 1),
      precio: aTexto(r.precio),
    }));
    setFilas((fs) => {
      const i = fs.findIndex((f) => f.clave === k);
      const vacia = !fs[i].pn && !fs[i].descripcion && !fs[i].precio;
      return [...fs.slice(0, i + (vacia ? 0 : 1)), ...leidas, ...fs.slice(i + 1)];
    });
    setCambios(true);
    // Las filas pegadas sin descripción se completan desde los catálogos.
    completarDescripciones(leidas.filter((r) => r.pn && !r.descripcion.trim()).map((r) => ({ clave: r.clave, pn: r.pn })));
  }

  function guardar() {
    setError("");
    setAviso("");
    iniciar(async () => {
      const r = await guardarPresupuesto(datos());
      if ("error" in r) {
        setError(r.error);
        return;
      }
      setCambios(false);
      setAviso("Presupuesto guardado.");
      if (!p.id) {
        setP((x) => ({ ...x, id: r.id }));
        router.replace(`/presupuestos/emitir?id=${r.id}`, { scroll: false });
      }
      router.refresh();
    });
  }

  // Vista previa del PDF sin guardar. La pestaña se abre antes de esperar, si no el celular la bloquea.
  async function vistaPrevia() {
    setError("");
    setViendo(true);
    const ventana = window.open("", "_blank");
    try {
      const r = await fetch("/api/presupuestos/emitidos/vista", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos()),
      });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? "No se pudo armar el PDF.");
      const url = URL.createObjectURL(await r.blob());
      if (ventana) ventana.location.href = url;
      else window.open(url, "_blank");
    } catch (e) {
      ventana?.close();
      setError(e instanceof Error ? e.message : String(e));
    }
    setViendo(false);
  }

  const color = p.membrete === "daysa" ? "border-sky-400" : "border-cyan-400";

  return (
    <div className="space-y-4">
      <section className="tarjeta space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="subtitulo text-amarillo">Presupuestos</p>
            <h1 className="titulo mt-1">{p.id ? `Presupuesto ${p.numero ? `N° ${p.numero}` : `#${p.id}`}` : "Emitir presupuesto"}</h1>
          </div>
          <Link href="/presupuestos" className="enlace text-sm">
            ← Volver
          </Link>
        </div>

        <fieldset>
          <legend className="etiqueta">Hoja membretada</legend>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(MEMBRETES) as Membrete[]).map((m) => (
              <Opcion
                key={m}
                activo={p.membrete === m}
                onClick={() => elegirMembrete(m)}
                texto={MEMBRETES[m].nombre}
                detalle={`Firma: ${MEMBRETES[m].firma.nombre}`}
              />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="etiqueta">Tipo de presupuesto</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {(Object.keys(MODELOS) as Modelo[]).map((m) => (
              <Opcion key={m} activo={p.modelo === m} onClick={() => cambiar("modelo", m)} texto={MODELOS[m].texto} detalle={MODELOS[m].detalle} />
            ))}
          </div>
        </fieldset>
      </section>

      <section className={`tarjeta relative z-[5] space-y-4 border-l-4 p-5 sm:p-6 ${color}`}>
        <p className="subtitulo">Encabezado</p>
        <div className="grid gap-4 sm:grid-cols-4">
          <Campo
            id="numero"
            texto="Presupuesto N°"
            valor={p.numero}
            onChange={(v) => cambiar("numero", v)}
            placeholder={p.fecha >= "2027" ? `0001-${p.fecha.slice(2, 4)}` : p.membrete === "daysa" ? "26133/26" : "1301-25"}
            mono
          />
          <Campo id="fecha" texto="Fecha" tipo="date" valor={p.fecha} onChange={(v) => cambiarNumeracion({ fecha: v })} />
          <div className="sm:col-span-2">
            <Campo id="lugar" texto="Lugar (va antes de la fecha)" valor={p.lugar} onChange={(v) => cambiar("lugar", v)} />
          </div>
          <div className={clienteAncho ? "sm:col-span-4" : "sm:col-span-2"}>
            <SelectorCliente
              clientes={clientes}
              anteriores={anteriores}
              falta={faltaClientes}
              valor={p.cliente}
              clienteId={p.cliente_id ?? null}
              onEscribir={(v) => {
                setP((x) => ({ ...x, cliente: v, cliente_id: null }));
                setCambios(true);
              }}
              onElegir={elegirCliente}
              onEditar={setClienteAncho}
              datosActuales={() => ({
                atencion: p.atencion,
                lugar_entrega: p.lugar_entrega,
                plazo_pago: [pago, pagoExtra.trim()].filter(Boolean).join(" "),
                ...envio,
              })}
            />
          </div>
          <div className="sm:col-span-2">
            <Campo
              id="atencion"
              texto="At. (persona o embarcación)"
              valor={p.atencion}
              onChange={(v) => cambiar("atencion", v)}
              placeholder="Sr. Julio Cañiza · R/E Don Kasbergen"
            />
          </div>
          <div className="sm:col-span-2">
            <Campo
              id="referencia"
              texto="Título / referencia"
              valor={p.referencia}
              onChange={(v) => cambiar("referencia", v)}
              placeholder="Provisión de repuestos para motor MAK 8M20"
            />
          </div>
          <div className="sm:col-span-2">
            <Campo
              id="referencia_detalle"
              texto="Ref. (opcional)"
              valor={p.referencia_detalle}
              onChange={(v) => cambiar("referencia_detalle", v)}
              placeholder="Ref.: SC 10360 · OM17767"
            />
          </div>
        </div>
      </section>

      {llevaTabla(p.modelo) && (
        <section className="tarjeta space-y-3 p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="subtitulo">Repuestos · {filas.length}</p>
            <p className="text-xs secundario">Al escribir el PN se completa la descripción si está en los catálogos. Podés pegar filas de Excel en el PN: PN, descripción, cantidad, precio.</p>
          </div>
          <div className="hidden grid-cols-[2rem_9rem_1fr_5rem_7rem_8rem_2rem] gap-2 px-1 text-xs font-semibold uppercase tracking-wide text-apagado sm:grid">
            <span>Ítem</span>
            <span>PN</span>
            <span>Descripción</span>
            <span className="text-right">Cant.</span>
            <span className="text-right">P. unitario</span>
            <span className="text-right">Valorizado</span>
            <span />
          </div>
          <ul className="space-y-3 sm:space-y-1.5">
            {filas.map((f, i) => {
              const v = valorizado({ cantidad: aNumero(f.cantidad), precio: aNumero(f.precio) });
              return (
                <li
                  key={f.clave}
                  className="grid grid-cols-[2rem_1fr_2rem] items-center gap-2 rounded-md border border-borde/60 p-2 sm:grid-cols-[2rem_9rem_1fr_5rem_7rem_8rem_2rem] sm:border-0 sm:p-0"
                >
                  <span className="text-center font-mono text-sm text-apagado">{i + 1}</span>
                  <input
                    aria-label={`PN del ítem ${i + 1}`}
                    value={f.pn}
                    onChange={(e) => cambiarFila(f.clave, "pn", e.target.value)}
                    onPaste={(e) => pegar(f.clave, e)}
                    placeholder="PN"
                    className="campo-pn text-sm"
                    autoCapitalize="characters"
                  />
                  <button
                    type="button"
                    onClick={() => setFilas((fs) => (fs.length > 1 ? fs.filter((x) => x.clave !== f.clave) : [filaVacia()]))}
                    aria-label={`Quitar ítem ${i + 1}`}
                    className="row-span-1 text-lg text-apagado hover:text-red-400 sm:order-last"
                  >
                    ×
                  </button>
                  <input
                    aria-label={`Descripción del ítem ${i + 1}`}
                    value={f.descripcion}
                    onChange={(e) => cambiarFila(f.clave, "descripcion", e.target.value)}
                    placeholder={
                      catalogo[f.clave] === "buscando"
                        ? "Buscando en catálogos..."
                        : catalogo[f.clave] === "no-esta"
                          ? "No está en los catálogos: escribila"
                          : "Descripción"
                    }
                    className="campo col-span-3 text-sm sm:col-span-1"
                  />
                  <div className="col-span-3 grid grid-cols-3 gap-2 sm:contents">
                    <input
                      aria-label={`Cantidad del ítem ${i + 1}`}
                      value={f.cantidad}
                      onChange={(e) => cambiarFila(f.clave, "cantidad", e.target.value)}
                      inputMode="decimal"
                      placeholder="Cant."
                      className="campo text-right font-mono text-sm"
                    />
                    <input
                      aria-label={`Precio unitario del ítem ${i + 1}`}
                      value={f.precio}
                      onChange={(e) => cambiarFila(f.clave, "precio", e.target.value)}
                      inputMode="decimal"
                      placeholder="P. unit."
                      className="campo text-right font-mono text-sm"
                    />
                    <span className="self-center text-right font-mono text-sm text-emerald-300">{v != null ? precioUsd(v) : "—"}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borde/60 pt-3">
            <button type="button" onClick={() => setFilas((fs) => [...fs, filaVacia()])} className="boton-secundario">
              + Agregar ítem
            </button>
            <p className="font-mono">
              <span className="mr-3 text-xs uppercase tracking-wide text-apagado">
                {p.modelo === "repuestos" ? "Total presupuestado" : "Subtotal repuestos"}
              </span>
              <span className="text-lg font-semibold text-white">{precioUsd(t.repuestos)}</span>
            </p>
          </div>
        </section>
      )}

      {llevaDetalle(p.modelo) && (
        <section className="tarjeta space-y-3 p-5 sm:p-6">
          <p className="subtitulo">{tituloDetalle(p.modelo)}</p>
          <ul className="space-y-3">
            {detalles.map((d, i) => (
              <li key={d.clave} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_9rem_2rem]">
                <textarea
                  aria-label={`Detalle ${i + 1}`}
                  rows={3}
                  value={d.descripcion}
                  onChange={(e) => {
                    setDetalles((ds) => ds.map((x) => (x.clave === d.clave ? { ...x, descripcion: e.target.value } : x)));
                    setCambios(true);
                  }}
                  placeholder={p.modelo === "servicios" ? "Detalle del trabajo presupuestado" : "Mano de obra, traslado, flete..."}
                  className="campo col-span-2 text-sm sm:col-span-1"
                />
                <input
                  aria-label={`Precio del detalle ${i + 1}`}
                  value={d.precio}
                  onChange={(e) => {
                    setDetalles((ds) => ds.map((x) => (x.clave === d.clave ? { ...x, precio: e.target.value } : x)));
                    setCambios(true);
                  }}
                  inputMode="decimal"
                  placeholder="Precio USD"
                  className="campo self-start text-right font-mono text-sm"
                />
                <button
                  type="button"
                  onClick={() => setDetalles((ds) => (ds.length > 1 ? ds.filter((x) => x.clave !== d.clave) : [detalleVacio()]))}
                  aria-label={`Quitar detalle ${i + 1}`}
                  className="self-start pt-2 text-lg text-apagado hover:text-red-400"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borde/60 pt-3">
            <button type="button" onClick={() => setDetalles((ds) => [...ds, detalleVacio()])} className="boton-secundario">
              + Agregar renglón
            </button>
            <p className="font-mono">
              <span className="mr-3 text-xs uppercase tracking-wide text-apagado">{p.modelo === "servicios" ? "Total presupuestado" : "Total general"}</span>
              <span className="text-lg font-semibold text-white">{precioUsd(t.total)}</span>
            </p>
          </div>
          <p className="text-xs secundario">Precio 0 sale como “Sin cargo”; sin precio, el renglón va sin importe.</p>
        </section>
      )}

      <section className="tarjeta space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="subtitulo">Condiciones de la oferta</p>
          <p className="text-xs font-semibold text-apagado">{LEYENDA_IVA} · valores en USD</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-[14rem_1fr] sm:items-center">
          <label htmlFor="entrega" className="text-sm font-semibold text-white">
            1. Tiempo de entrega
          </label>
          <div className="flex items-center gap-2">
            <input
              id="entrega"
              value={entrega}
              onChange={(e) => {
                setEntrega(e.target.value);
                setCambios(true);
              }}
              inputMode="numeric"
              className="campo w-24 text-right font-mono"
            />
            <span className="text-sm secundario">días</span>
          </div>

          <label htmlFor="pago" className="text-sm font-semibold text-white">
            2. Plazo de pago
          </label>
          <div className="flex flex-wrap gap-2">
            <select
              id="pago"
              value={pago}
              onChange={(e) => {
                setPago(e.target.value);
                setCambios(true);
              }}
              className="campo w-32"
            >
              {PLAZOS_PAGO.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <input
              aria-label="Aclaración del plazo de pago"
              value={pagoExtra}
              onChange={(e) => {
                setPagoExtra(e.target.value);
                setCambios(true);
              }}
              placeholder="de fecha factura (opcional)"
              className="campo min-w-0 flex-1"
            />
          </div>

          <label htmlFor="oferta" className="text-sm font-semibold text-white">
            3. Mantenimiento de oferta
          </label>
          <div className="flex items-center gap-2">
            <input
              id="oferta"
              value={oferta}
              onChange={(e) => {
                setOferta(e.target.value);
                setCambios(true);
              }}
              inputMode="numeric"
              className="campo w-24 text-right font-mono"
            />
            <span className="text-sm secundario">días</span>
          </div>

          <label htmlFor="aclaraciones" className="text-sm font-semibold text-white sm:self-start sm:pt-2">
            4. Aclaraciones
          </label>
          <textarea
            id="aclaraciones"
            rows={2}
            value={p.aclaraciones}
            onChange={(e) => cambiar("aclaraciones", e.target.value)}
            placeholder="Aclaraciones de este presupuesto"
            className="campo"
          />

          <label htmlFor="lugar_entrega" className="text-sm font-semibold text-white">
            5. Lugar de entrega
          </label>
          <input
            id="lugar_entrega"
            value={p.lugar_entrega}
            onChange={(e) => cambiar("lugar_entrega", e.target.value)}
            placeholder="Depósito Complejo Barrail"
            className="campo"
          />
        </div>
      </section>

      <section className="tarjeta space-y-3 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={guardar} disabled={guardando} className="boton">
            {guardando ? "Guardando..." : p.id ? "Guardar cambios" : "Guardar presupuesto"}
          </button>
          <button type="button" onClick={vistaPrevia} disabled={viendo} className="boton-secundario">
            {viendo ? "Armando..." : "Vista previa PDF"}
          </button>
          {p.id && !cambios && (
            <a href={`/api/presupuestos/emitidos/${p.id}/pdf`} target="_blank" rel="noreferrer" className="boton-secundario">
              Ver PDF guardado
            </a>
          )}
          <span className="ml-auto font-mono text-sm">
            Total <span className="text-lg font-semibold text-white">{precioUsd(t.total)}</span>
          </span>
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        {aviso && !cambios && <p className="text-sm text-emerald-300">{aviso}</p>}
        {cambios && p.id && <p className="text-xs text-amber-300">Hay cambios sin guardar: guardá antes de enviarlo.</p>}
        {p.id && !cambios ? (
          <EnviarPresupuesto
            key={`${p.cliente_id ?? ""}|${envio.telefono}|${envio.email}`}
            id={p.id}
            cliente={p.cliente}
            numero={p.numero}
            empresa={MEMBRETES[p.membrete].nombre}
            inicial={envio}
          />
        ) : (
          !p.id && <p className="text-xs secundario">Después de guardarlo aparecen los botones para mandarlo al cliente por WhatsApp o mail.</p>
        )}
      </section>
    </div>
  );
}

function Opcion({ activo, onClick, texto, detalle }: { activo: boolean; onClick: () => void; texto: string; detalle: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={`block h-full rounded-md border p-3 text-left transition ${activo ? "border-acento bg-acento/10" : "border-borde bg-fondo hover:border-apagado"}`}
    >
      <span className="block font-semibold text-white">{texto}</span>
      <span className="block text-xs secundario">{detalle}</span>
    </button>
  );
}

function Campo(p: {
  id: string;
  texto: string;
  valor: string;
  onChange: (v: string) => void;
  tipo?: string;
  lista?: string;
  placeholder?: string;
  mono?: boolean;
}) {
  return (
    <div>
      <label className="etiqueta" htmlFor={p.id}>
        {p.texto}
      </label>
      <input
        id={p.id}
        type={p.tipo ?? "text"}
        value={p.valor}
        onChange={(e) => p.onChange(e.target.value)}
        list={p.lista}
        placeholder={p.placeholder}
        className={`campo ${p.mono ? "font-mono" : ""}`}
      />
    </div>
  );
}
