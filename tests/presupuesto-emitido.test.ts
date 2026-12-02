import { describe, expect, it } from "vitest";
import {
  aNumero,
  categoriaServicio,
  condiciones,
  fechaLarga,
  leerPegado,
  nombreArchivo,
  nombreDeDisposicion,
  disposicion,
  nuevoPresupuesto,
  mismoNumero,
  numeroSiguiente,
  pasoSiguiente,
  totales,
  validar,
  valorizado,
} from "@/lib/presupuesto-emitido";
import { generarPresupuestoPdf } from "@/lib/presupuesto-emitido-pdf";

// Renglones del presupuesto 26133/26 de DAYSA: el total es la suma del valorizado, no de los precios unitarios.
const daysa = [
  { pn: "2.2108 BB", descripcion: "Junta", cantidad: 12, precio: 417.2 },
  { pn: "2.1110-038", descripcion: "Junta tórica", cantidad: 12, precio: 42 },
  { pn: "2.1110-041", descripcion: "Junta tórica", cantidad: 12, precio: 11.2 },
  { pn: "2.8320-003", descripcion: "Cooling water distributing pipe", cantidad: 12, precio: 8.96 },
  { pn: "2.1110-113", descripcion: "Anti-polishing ring", cantidad: 12, precio: 420 },
  { pn: "2.2151-005C", descripcion: "Anillo", cantidad: 24, precio: 252 },
  { pn: "2.2151-004D", descripcion: "Anillo", cantidad: 24, precio: 70 },
];

describe("emitir presupuesto", () => {
  it("valoriza cantidad × precio y suma el valorizado", () => {
    expect(valorizado({ cantidad: 12, precio: 417.2 })).toBe(5006.4);
    expect(valorizado({ cantidad: null, precio: 10 })).toBeNull();
    expect(totales({ modelo: "repuestos", renglones: daysa, detalles: [] }).total).toBe(18520.32);
  });

  it("suma solo lo que muestra cada modelo", () => {
    const detalles = [{ descripcion: "Mano de obra", precio: 2800 }, { descripcion: "Traslado", precio: 350 }];
    expect(totales({ modelo: "repuestos", renglones: daysa, detalles })).toEqual({ repuestos: 18520.32, servicios: 0, total: 18520.32 });
    expect(totales({ modelo: "repuestos-servicios", renglones: daysa, detalles }).total).toBe(21670.32);
    expect(totales({ modelo: "servicios", renglones: daysa, detalles }).total).toBe(3150);
  });

  it("sugiere el número siguiente con el año, en el formato de cada empresa", () => {
    const hoy = new Date("2026-11-26T12:00:00");
    expect(numeroSiguiente(["26133/26", "26131/26"], "daysa", hoy)).toBe("26134/26");
    expect(numeroSiguiente(["1301-26"], "tecnica-naval", hoy)).toBe("1302-26");
    expect(numeroSiguiente([], "daysa", hoy)).toBe("");
  });

  it("lee números escritos a mano", () => {
    expect(aNumero("417,20")).toBe(417.2);
    expect(aNumero("1.234,56")).toBe(1234.56);
    expect(aNumero("1,234.56")).toBe(1234.56);
    expect(aNumero("8.96")).toBe(8.96);
    expect(aNumero("6.850")).toBe(6850);
    expect(aNumero("USD 70")).toBe(70);
    expect(aNumero("")).toBeNull();
  });

  it("reparte filas pegadas desde Excel", () => {
    expect(leerPegado("2.2108 BB\tJunta\t12\t417,20\t5.006,40\n2.1110-038\tJunta tórica\t12\t42")).toEqual([
      { pn: "2.2108 BB", descripcion: "Junta", cantidad: 12, precio: 417.2 },
      { pn: "2.1110-038", descripcion: "Junta tórica", cantidad: 12, precio: 42 },
    ]);
    expect(leerPegado("1\t8125412\tJunta\t16\t38,5")).toEqual([{ pn: "8125412", descripcion: "Junta", cantidad: 16, precio: 38.5 }]);
    expect(leerPegado("8125412\t16\t38,5")).toEqual([{ pn: "8125412", descripcion: "", cantidad: 16, precio: 38.5 }]);
  });

  it("arma fecha, condiciones y nombre de archivo", () => {
    expect(fechaLarga("2026-10-16", "Asunción")).toBe("Asunción, 16 de octubre de 2026");
    const c = condiciones({ entrega_dias: 30, plazo_pago: "45 días", oferta_dias: 15, aclaraciones: "", lugar_entrega: "Depósito" });
    expect(c.map(([k]) => k)).toEqual(["Tiempo de entrega", "Plazo de pago", "Mantenimiento de oferta", "Aclaraciones", "Lugar de entrega"]);
    expect(c[0][1]).toBe("30 días");
    expect(nombreArchivo({ membrete: "tecnica-naval", numero: "1301-25", cliente: "Cargill", referencia: "Overhaul MTU", fecha: "2026-12-02" })).toBe(
      "Ppto 1301-25 - Cargill - Overhaul MTU - 02-12-2026 . TNS.pdf",
    );
    expect(nombreArchivo({ membrete: "daysa", numero: "26133/26", cliente: 'Naviera "Sur": S.A.', referencia: "", fecha: "2026-12-02" })).toBe(
      "Ppto 26133-26 - Naviera Sur S.A. - 02-12-2026 . DYS.pdf",
    );
    expect(nombreDeDisposicion(disposicion("inline", "Ppto 1 - Petróleos - 02-12-2026 . DYS.pdf"))).toBe("Ppto 1 - Petróleos - 02-12-2026 . DYS.pdf");
    expect(disposicion("inline", "Ppto 1 - Petróleos . DYS.pdf")).toMatch(/^inline; filename="Ppto 1 - Petroleos . DYS.pdf"; filename\*=UTF-8''/);
  });

  it("valida lo mínimo y descarta renglones vacíos", () => {
    const p = { ...nuevoPresupuesto("daysa", "repuestos"), cliente: "LHG" };
    expect(validar(p)).toEqual({ ok: false, error: "Cargá al menos un renglón en la tabla." });
    const v = validar({ ...p, renglones: [...daysa, { pn: "", descripcion: " ", cantidad: 1, precio: null }] });
    expect(v.ok && v.datos.renglones).toHaveLength(7);
    expect(validar({ ...p, modelo: "servicios" })).toEqual({ ok: false, error: "Escribí el detalle del servicio." });
    expect(validar({ ...p, cliente: " " })).toEqual({ ok: false, error: "Falta el cliente." });
  });

  it("clasifica los servicios", () => {
    expect(categoriaServicio("Flete a bordo", "repuestos-servicios")).toBe("Flete / logística");
    expect(categoriaServicio("Cambio de conjuntos de potencia", "repuestos-servicios")).toBe("Mano de obra");
    expect(categoriaServicio("Cambio de conjuntos de potencia", "servicios")).toBe("Otro");
  });

  it("genera el PDF de los tres modelos, aunque ocupe más de una hoja", async () => {
    const base = { ...nuevoPresupuesto("tecnica-naval", "repuestos-servicios"), cliente: "Cargill", numero: "1301-25", fecha: "2025-10-14" };
    const muchos = Array.from({ length: 40 }, (_, i) => ({ ...daysa[i % 7], pn: `PN-${i}` }));
    for (const modelo of ["repuestos", "repuestos-servicios", "servicios"] as const) {
      const pdf = await generarPresupuestoPdf({ ...base, modelo, renglones: muchos, detalles: [{ descripcion: "Mano de obra\ncon prueba", precio: 0 }] });
      expect(Buffer.from(pdf.slice(0, 5)).toString()).toBe("%PDF-");
    }
  });
});

describe("numeración desde 2027", () => {
  it("empieza en 0001 y avanza por primos", () => {
    expect(numeroSiguiente([], "daysa", "2027-01-02")).toBe("0001-27");
    expect(numeroSiguiente(["0001-27"], "daysa", "2027-01-02")).toBe("0002-27");
    expect(numeroSiguiente(["0002-27", "0001-27"], "daysa", "2027-01-02")).toBe("0003-27");
    expect(numeroSiguiente(["0003-27"], "tecnica-naval", "2027-03-01")).toBe("0005-27");
    expect(numeroSiguiente(["0007-27"], "daysa", "2027-03-01")).toBe("0011-27");
    expect(numeroSiguiente(["0089-27"], "daysa", "2027-03-01")).toBe("0097-27");
    const serie = ["0001-27"];
    for (let i = 0; i < 9; i++) serie.unshift(numeroSiguiente(serie, "daysa", "2027-06-01"));
    expect(serie.reverse()).toEqual(["0001-27", "0002-27", "0003-27", "0005-27", "0007-27", "0011-27", "0013-27", "0017-27", "0019-27", "0023-27"]);
  });

  it("vuelve a 0001 cada año y no mira los números viejos", () => {
    expect(numeroSiguiente(["0997-27", "26133/26"], "daysa", "2028-01-03")).toBe("0001-28");
    expect(numeroSiguiente(["26133/26", "26140/26"], "daysa", "2027-01-01")).toBe("0001-27");
    expect(numeroSiguiente(["0013-27", "26140/26"], "daysa", "2026-12-30")).toBe("26141/26");
  });

  it("se puede pasar a correlativa", () => {
    expect(pasoSiguiente(1, "correlativa")).toBe(2);
    expect(pasoSiguiente(7, "correlativa")).toBe(8);
    expect(pasoSiguiente(0, "primos")).toBe(1);
    expect(pasoSiguiente(1, "primos")).toBe(2);
    expect(pasoSiguiente(13, "primos")).toBe(17);
  });

  it("exige el formato 0001-27 desde 2027", () => {
    const p = { ...nuevoPresupuesto(), cliente: "LHG", fecha: "2027-02-01", renglones: [{ pn: "1", descripcion: "x", cantidad: 1, precio: 1 }] };
    expect(validar({ ...p, numero: "0005-27" }).ok).toBe(true);
    expect(validar({ ...p, numero: "5-27" }).ok).toBe(false);
    expect(validar({ ...p, numero: "0005-26" }).ok).toBe(false);
    expect(validar({ ...p, numero: "26133/26", fecha: "2026-12-01" }).ok).toBe(true);
  });

  it("detecta el número repetido", () => {
    expect(mismoNumero("0005-27", " 0005-27")).toBe(true);
    expect(mismoNumero("0005-27", "0007-27")).toBe(false);
    expect(mismoNumero("", "")).toBe(false);
  });
});
