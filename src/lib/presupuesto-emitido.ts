// Reglas de "Emitir presupuesto", sin dependencias del servidor (se prueban en tests/presupuesto-emitido.test.ts).

export const MEMBRETES = {
  daysa: {
    nombre: "DAYSA",
    razonSocial: "David Esteban Ferreira Agafonoff",
    separador: "/",
    cierre: ["Aguardamos sus comentarios.", "Saludos cordiales."],
    firma: { nombre: "David E. Ferreira Agafonoff", cargo: "DAYSA", lineas: ["davidf@daysa.com.py · +595 971 598 512"] },
  },
  "tecnica-naval": {
    nombre: "Técnica Naval y Servicios",
    razonSocial: "Técnica Naval y Servicios",
    separador: "-",
    cierre: ["Sin otro particular, lo saluda muy atentamente."],
    firma: { nombre: "Ing. Roberto Coniglio", cargo: "Responsable Técnico", lineas: ["Técnica Naval y Servicios"] },
  },
} as const;
export type Membrete = keyof typeof MEMBRETES;
export const esMembrete = (m: unknown): m is Membrete => typeof m === "string" && m in MEMBRETES;

export const MODELOS = {
  repuestos: { texto: "Repuestos", detalle: "Tabla de PN, cantidad y precio" },
  "repuestos-servicios": { texto: "Repuestos + mano de obra / logística", detalle: "Tabla y cuadro de detalle con precio" },
  servicios: { texto: "Servicios", detalle: "Solo el detalle del trabajo con su precio" },
} as const;
export type Modelo = keyof typeof MODELOS;
export const esModelo = (m: unknown): m is Modelo => typeof m === "string" && m in MODELOS;
export const llevaTabla = (m: Modelo) => m !== "servicios";
export const llevaDetalle = (m: Modelo) => m !== "repuestos";
export const tituloDetalle = (m: Modelo) => (m === "servicios" ? "Detalle del servicio" : "Mano de obra y costos logísticos");

export const PLAZOS_PAGO = ["30 días", "45 días", "60 días"] as const;
export const MONEDA = "USD";
export const LEYENDA_IVA = "PRECIOS IVA INCLUIDO";

export type Renglon = { pn: string; descripcion: string; cantidad: number | null; precio: number | null };
export type Detalle = { descripcion: string; precio: number | null };

export type PresupuestoEmitido = {
  id?: number;
  cliente_id?: string | null; // cliente elegido de la base de clientes
  membrete: Membrete;
  modelo: Modelo;
  numero: string;
  fecha: string; // AAAA-MM-DD
  lugar: string; // "Asunción"
  cliente: string;
  atencion: string;
  referencia: string;
  referencia_detalle: string;
  renglones: Renglon[];
  detalles: Detalle[];
  entrega_dias: number | null;
  plazo_pago: string;
  oferta_dias: number | null;
  aclaraciones: string;
  lugar_entrega: string;
};

const redondear = (n: number) => Math.round(n * 100) / 100;

// Valorizado = cantidad × precio unitario. El total es la suma del valorizado (nunca de los precios unitarios).
export const valorizado = (r: Pick<Renglon, "cantidad" | "precio">) => (r.cantidad != null && r.precio != null ? redondear(r.cantidad * r.precio) : null);
export const totalRenglones = (rs: Renglon[]) => redondear(rs.reduce((s, r) => s + (valorizado(r) ?? 0), 0));
export const totalDetalles = (ds: Detalle[]) => redondear(ds.reduce((s, d) => s + (d.precio ?? 0), 0));

// Solo cuenta lo que se muestra según el modelo: la tabla, el detalle o los dos.
export function totales(p: Pick<PresupuestoEmitido, "modelo" | "renglones" | "detalles">) {
  const repuestos = llevaTabla(p.modelo) ? totalRenglones(p.renglones) : 0;
  const servicios = llevaDetalle(p.modelo) ? totalDetalles(p.detalles) : 0;
  return { repuestos, servicios, total: redondear(repuestos + servicios) };
}

export const formatoPrecio = (n: number) => n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const precioUsd = (n: number) => `${MONEDA} ${formatoPrecio(n)}`;
export const formatoCantidad = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 3 });

// Numeración desde el 01/01/2027: "0001-27", con 4 cifras y el año al final. Cada empresa (DAYSA y Técnica Naval) lleva
// su propia serie, compartida entre repuestos, repuestos + mano de obra y servicios, y vuelve a 0001 cada año.
// Después del 0001 avanza solo por números primos: 0001, 0002, 0003, 0005, 0007, 0011, 0013...
// Para pasar a correlativa (0001, 0002, 0003...) alcanza con cambiar NUMERACION a "correlativa".
export const ANIO_NUMERACION_NUEVA = 2027;
export const NUMERACION: "primos" | "correlativa" = "primos";

export const esPrimo = (n: number) => {
  if (!Number.isInteger(n) || n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};

// Número que sigue al último usado en la serie nueva.
export function pasoSiguiente(ultimo: number, modo: "primos" | "correlativa" = NUMERACION): number {
  let n = Math.max(0, Math.floor(ultimo)) + 1;
  if (modo === "primos" && ultimo >= 1) while (!esPrimo(n)) n++;
  return n;
}

// Año (4 cifras) de una fecha "AAAA-MM-DD" o de un Date.
const anioDe = (fecha: string | Date) => (typeof fecha === "string" ? Number(/^(\d{4})/.exec(fecha)?.[1]) || new Date().getFullYear() : fecha.getFullYear());
export const usaNumeracionNueva = (fecha: string | Date) => anioDe(fecha) >= ANIO_NUMERACION_NUEVA;

// "0005-27" → 5 si es del año 27; cualquier otro formato o año → null.
export function numeroDeSerie(numero: string | null | undefined, anio2: string): number | null {
  const m = /^\s*(\d{1,6})\s*-\s*(\d{2})\s*$/.exec(numero ?? "");
  return m && m[2] === anio2 ? Number(m[1]) : null;
}

// Número que se sugiere para el próximo presupuesto de una empresa, según el año de la fecha del presupuesto.
// Desde 2027: serie nueva "0001-27" (ver arriba). Antes: el último + 1 con el formato de siempre
// (DAYSA usa "26133/26", Técnica Naval "1301-25"); sin presupuestos previos queda para escribirlo a mano.
export function numeroSiguiente(ultimos: (string | null)[], membrete: Membrete, fecha: string | Date = new Date()): string {
  const anio = String(anioDe(fecha)).slice(-2);
  if (usaNumeracionNueva(fecha)) {
    const usados = ultimos.map((n) => numeroDeSerie(n, anio)).filter((n): n is number => n != null && n > 0);
    const n = usados.length ? pasoSiguiente(Math.max(...usados)) : 1;
    return `${String(n).padStart(4, "0")}-${anio}`;
  }
  const sep = MEMBRETES[membrete].separador;
  const numeros = ultimos
    .filter((n) => n?.trim().endsWith(`${sep}${anio}`))
    .map((n) => Number(/^\s*(\d+)/.exec(n ?? "")?.[1]))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (!numeros.length) return "";
  return `${Math.max(...numeros) + 1}${sep}${anio}`;
}

// El mismo número no puede repetirse en una empresa (se comparan sin espacios ni ceros a la izquierda).
export const mismoNumero = (a: string | null | undefined, b: string | null | undefined) => {
  const n = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, "").replace(/^0+(?=\d)/, "").toLowerCase();
  return !!n(a) && n(a) === n(b);
};

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
// "Asunción, 16 de octubre de 2026"
export function fechaLarga(fecha: string, lugar: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  const texto = m ? `${Number(m[3])} de ${MESES[Number(m[2]) - 1]} de ${m[1]}` : fecha;
  return lugar.trim() ? `${lugar.trim()}, ${texto}` : texto;
}

// Las 5 condiciones de la oferta, como se imprimen.
export function condiciones(p: Pick<PresupuestoEmitido, "entrega_dias" | "plazo_pago" | "oferta_dias" | "aclaraciones" | "lugar_entrega">): [string, string][] {
  const dias = (n: number | null) => (n == null ? "" : `${n} ${n === 1 ? "día" : "días"}`);
  return [
    ["Tiempo de entrega", dias(p.entrega_dias)],
    ["Plazo de pago", p.plazo_pago.trim()],
    ["Mantenimiento de oferta", dias(p.oferta_dias)],
    ["Aclaraciones", p.aclaraciones.trim()],
    ["Lugar de entrega", p.lugar_entrega.trim()],
  ];
}

// Número escrito a mano o copiado: "1.234,56", "1,234.56", "12,5", "6.850", "USD 70". Vacío o inválido → null.
export function aNumero(s: string): number | null {
  let t = s.trim().replace(/[^\d.,-]/g, "");
  if (!t) return null;
  if (t.includes(",") && t.includes(".")) t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else if (t.includes(","))
    t = t.replace(",", "."); // coma decimal, como se escribe acá
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ""); // "6.850" = seis mil ochocientos cincuenta
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

// Pegar desde Excel: una fila por renglón, columnas separadas por tabulación. Acepta PN · Descripción · Cantidad · Precio,
// o con el número de ítem adelante, o PN · Cantidad · Precio. La columna Valorizado, si viene, se ignora.
export function leerPegado(texto: string): Renglon[] {
  const numero = (s: string | undefined) => (s ? aNumero(s) : null);
  const esNumero = (s: string | undefined) => !!s && /^\s*[\d.,\s$USD-]+\s*$/i.test(s) && numero(s) != null;
  return texto
    .split(/\r?\n/)
    .map((l) => l.split("\t").map((c) => c.trim()))
    .filter((c) => c.some(Boolean))
    .map((c) => {
      if (c.length >= 4 && /^\d{1,3}$/.test(c[0]) && c[2] && !esNumero(c[2])) c = c.slice(1); // número de ítem: 1 · PN · Descripción · ...
      const [pn = "", segunda, ...resto] = c;
      if (esNumero(segunda)) return { pn, descripcion: "", cantidad: numero(segunda), precio: numero(resto[0]) };
      return { pn, descripcion: segunda ?? "", cantidad: numero(resto[0]), precio: numero(resto[1]) };
    });
}

// Revisa y limpia lo que llega del formulario antes de guardar.
export function validar(p: PresupuestoEmitido): { ok: true; datos: PresupuestoEmitido } | { ok: false; error: string } {
  if (!esMembrete(p.membrete)) return { ok: false, error: "Elegí el membrete." };
  if (!esModelo(p.modelo)) return { ok: false, error: "Elegí el tipo de presupuesto." };
  if (!p.cliente?.trim()) return { ok: false, error: "Falta el cliente." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.fecha ?? "")) return { ok: false, error: "Falta la fecha." };
  if (usaNumeracionNueva(p.fecha) && p.numero?.trim()) {
    const anio = p.fecha.slice(2, 4);
    if (!/^\d{4}-\d{2}$/.test(p.numero.trim()) || numeroDeSerie(p.numero, anio) == null)
      return { ok: false, error: `Desde 2027 el número va con 4 cifras y el año: 0001-${anio}.` };
  }
  const renglones = llevaTabla(p.modelo) ? (p.renglones ?? []).filter((r) => r.pn?.trim() || r.descripcion?.trim()) : [];
  const detalles = llevaDetalle(p.modelo) ? (p.detalles ?? []).filter((d) => d.descripcion?.trim()) : [];
  if (llevaTabla(p.modelo) && !renglones.length) return { ok: false, error: "Cargá al menos un renglón en la tabla." };
  if (p.modelo === "servicios" && !detalles.length) return { ok: false, error: "Escribí el detalle del servicio." };
  const t = (s: string | null | undefined) => (s ?? "").trim();
  const entero = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? null : Math.max(0, Math.round(n)));
  return {
    ok: true,
    datos: {
      ...p,
      numero: t(p.numero),
      lugar: t(p.lugar),
      cliente: t(p.cliente),
      cliente_id: typeof p.cliente_id === "string" && p.cliente_id.trim() ? p.cliente_id.trim() : null,
      atencion: t(p.atencion),
      referencia: t(p.referencia),
      referencia_detalle: t(p.referencia_detalle),
      renglones: renglones.map((r) => ({ pn: t(r.pn), descripcion: t(r.descripcion), cantidad: r.cantidad, precio: r.precio })),
      detalles: detalles.map((d) => ({ descripcion: t(d.descripcion), precio: d.precio })),
      entrega_dias: entero(p.entrega_dias),
      plazo_pago: t(p.plazo_pago),
      oferta_dias: entero(p.oferta_dias),
      aclaraciones: t(p.aclaraciones),
      lugar_entrega: t(p.lugar_entrega),
    },
  };
}

export function nuevoPresupuesto(membrete: Membrete = "daysa", modelo: Modelo = "repuestos"): PresupuestoEmitido {
  return {
    membrete,
    modelo,
    numero: "",
    fecha: new Date().toLocaleDateString("en-CA", { timeZone: "America/Asuncion" }),
    lugar: "Asunción",
    cliente: "",
    atencion: "",
    referencia: "",
    referencia_detalle: "",
    renglones: [{ pn: "", descripcion: "", cantidad: 1, precio: null }],
    detalles: [{ descripcion: "", precio: null }],
    entrega_dias: null,
    plazo_pago: "30 días",
    oferta_dias: 15,
    aclaraciones: "",
    lugar_entrega: "",
  };
}

// Siglas de cada empresa al final del nombre del archivo.
export const SIGLAS: Record<Membrete, string> = { daysa: "DYS", "tecnica-naval": "TNS" };

// Saca lo que no puede ir en un nombre de archivo (/ \\ : * ? " < > | y similares) y junta los espacios.
const limpiar = (s: string) =>
  s
    .replace(/[\\/]+/g, "-")
    .replace(/[:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[.\s-]+/, "");

// Fecha como la muestra la app (16/10/2026), con guiones para que sirva de nombre: 16-10-2026.
const fechaArchivo = (f: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(f);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : limpiar(f);
};

// "Ppto 26133-26 - LHG - Repuestos motor - 16-10-2026 . DYS" (sin referencia, esa parte no va).
export function nombrePresupuestoEmitido(p: Pick<PresupuestoEmitido, "membrete" | "numero" | "cliente" | "referencia" | "fecha">) {
  const partes = [limpiar(p.numero ?? "") ? `Ppto ${limpiar(p.numero)}` : "Ppto", limpiar(p.cliente ?? ""), limpiar(p.referencia ?? ""), fechaArchivo(p.fecha ?? "")];
  return `${partes.filter(Boolean).join(" - ")} . ${SIGLAS[p.membrete]}`.slice(0, 200);
}
export const nombreArchivo = (p: Pick<PresupuestoEmitido, "membrete" | "numero" | "cliente" | "referencia" | "fecha">) => `${nombrePresupuestoEmitido(p)}.pdf`;

// Encabezado de descarga: el nombre tal cual (con tildes) para los navegadores, y una copia sin tildes por si acaso.
export const disposicion = (tipo: "inline" | "attachment", nombre: string) =>
  `${tipo}; filename="${nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(nombre)}`;

// Lee el nombre de ese encabezado (el completo si viene).
export function nombreDeDisposicion(h: string | null): string | null {
  const utf = /filename\*=UTF-8''([^;]+)/i.exec(h ?? "")?.[1];
  if (utf) {
    try {
      return decodeURIComponent(utf);
    } catch {}
  }
  return /filename="([^"]+)"/.exec(h ?? "")?.[1] ?? null;
}

// Categoría del módulo de Servicios para un renglón del cuadro de detalle (mismas reglas que 0010_servicios_desde_presupuestos.sql).
export function categoriaServicio(descripcion: string, modelo: Modelo): string {
  const d = descripcion;
  if (/overhaul|top ?end|media vida|reparaci[oó]n general|major/i.test(d)) return "Overhaul";
  if (/rectific|encamis|metaliz|bru[nñ]id/i.test(d)) return "Rectificado";
  if (/flete|transporte|traslado|env[ií]o|log[ií]stic|courier|despacho/i.test(d)) return "Flete / logística";
  if (/inspecc|diagn[oó]st|revisi[oó]n|boroscop|an[aá]lisis|prueba|ensayo/i.test(d)) return "Inspección / diagnóstico";
  if (/montaje|desmontaje|instalaci|alineaci/i.test(d)) return "Montaje / instalación";
  if (/repar/i.test(d)) return "Reparación";
  if (/mano de obra|hora|t[eé]cnico|labor|vi[aá]tico/i.test(d) || modelo === "repuestos-servicios") return "Mano de obra";
  return "Otro";
}
