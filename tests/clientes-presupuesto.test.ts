import { describe, expect, it } from "vitest";
import { clienteVacio, deFila, filtrarClientes, validarCliente } from "@/lib/clientes-presupuesto";

const lista = [
  { ...clienteVacio("LHG Navegación"), id: "C0001", atencion: "Sr. Julio Cañiza" },
  { ...clienteVacio("Hidrovias do Brasil (HBSA)"), id: "C0002", ruc: "80012345-6" },
  { ...clienteVacio("Navegación Guaraní"), id: "C0003" },
];

describe("clientes de presupuestos", () => {
  it("filtra sin tildes y con varias palabras", () => {
    expect(filtrarClientes(lista, "navegacion").map((c) => c.id)).toEqual(["C0003", "C0001"]); // primero el que empieza así
    expect(filtrarClientes(lista, "nav guar").map((c) => c.id)).toEqual(["C0003"]);
    expect(filtrarClientes(lista, "cañiza").map((c) => c.id)).toEqual(["C0001"]);
    expect(filtrarClientes(lista, "80012345").map((c) => c.id)).toEqual(["C0002"]);
    expect(filtrarClientes(lista, "").length).toBe(3);
  });

  it("valida antes de guardar", () => {
    expect(validarCliente(clienteVacio("")).ok).toBe(false);
    expect(validarCliente({ ...clienteVacio("X"), email: "no-es-mail" }).ok).toBe(false);
    const r = validarCliente({ ...clienteVacio(" LHG "), plazo_pago: "30 días" });
    expect(r.ok && r.fila).toMatchObject({ empresa: "LHG", condicion_pago: "30 días", atencion: null });
  });

  it("lee la fila de la base", () => {
    expect(deFila({ id: "C0009", empresa: "X", condicion_pago: "45 días" })).toMatchObject({ id: "C0009", plazo_pago: "45 días", atencion: "" });
  });
});
