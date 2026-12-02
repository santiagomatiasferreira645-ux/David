import { describe, expect, it } from "vitest";
import { selectSinPrecios } from "@/lib/permisos-base";

describe("selectSinPrecios", () => {
  it("cambia las tablas con precios embebidas por su vista, con el mismo nombre de campo", () => {
    expect(selectSinPrecios("deposito_id, cantidad, stock_articulos (pn, precio_venta)")).toBe(
      "deposito_id, cantidad, stock_articulos:stock_articulos_sin_precio (pn, precio_venta)",
    );
    expect(selectSinPrecios("*, servicios(id), cotizaciones!inner(id)")).toBe(
      "*, servicios:servicios_sin_precio(id), cotizaciones:cotizaciones_sin_precio!inner(id)",
    );
  });

  it("respeta un alias que ya estaba", () => {
    expect(selectSinPrecios("art:stock_articulos(pn)")).toBe("art:stock_articulos_sin_precio(pn)");
  });

  it("no toca columnas ni otras tablas", () => {
    const cols = "id, pn, marca, condicion, costo_unitario, precio_venta, stock_existencias (deposito_id, cantidad), proveedores(empresa)";
    expect(selectSinPrecios(cols)).toBe(cols);
  });
});
