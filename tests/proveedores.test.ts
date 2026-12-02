import { describe, expect, it } from "vitest";
import { textoVinculos } from "@/lib/proveedores";

describe("textoVinculos", () => {
  it("vacío si no tiene nada ligado", () => {
    expect(textoVinculos(undefined)).toBe("");
    expect(textoVinculos({ cotizaciones: 0 })).toBe("");
  });
  it("singular y plural", () => {
    expect(textoVinculos({ cotizaciones: 1 })).toBe("1 precio");
    expect(textoVinculos({ presupuestos: 2 })).toBe("2 presupuestos");
  });
  it("une varias cosas con coma e y", () => {
    expect(textoVinculos({ cotizaciones: 3, presupuestos: 1, servicios: 2 })).toBe("3 precios, 1 presupuesto y 2 servicios");
  });
});
