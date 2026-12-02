// Usuarios "sin precios" (tabla perfiles en Supabase, migración 0014): usan la app para cargar datos,
// pero no ven precios, costos ni presupuestos. Este archivo no usa nada del servidor: lo importa también el middleware.

// El middleware consulta el permiso en cada pedido y lo pasa en este encabezado. Si alguien lo mandara
// desde afuera solo se restringiría a sí mismo: la base decide por su cuenta según su mail.
export const ENCABEZADO_SIN_PRECIOS = "x-sin-precios";

// Secciones que no pueden abrir: presupuestos (y sus PDF) y la carga de precios.
export const RUTAS_CON_PRECIOS = ["/presupuestos", "/cotizaciones", "/api/presupuestos", "/api/exportar", "/api/stock/pdf/enlace"];

// Tablas con precios y la vista sin precios que usan en su lugar (mismas columnas, precios vacíos).
export const VISTAS_SIN_PRECIO: Record<string, string> = {
  cotizaciones: "cotizaciones_sin_precio",
  stock_articulos: "stock_articulos_sin_precio",
  servicios: "servicios_sin_precio",
  presupuestos: "presupuestos_proveedor", // solo id y proveedor, para no dejar borrar un proveedor con presupuestos
};

// Cambia las tablas embebidas en un select ("*, stock_articulos (pn, ...)") por su vista, con alias
// para que el resultado venga con el mismo nombre de campo.
export function selectSinPrecios(columnas: string): string {
  return columnas.replace(/(\b\w+\s*:\s*)?\b(cotizaciones|stock_articulos|servicios)(?=\s*[!(])/g, (_m, alias: string | undefined, tabla: string) =>
    alias ? `${alias}${VISTAS_SIN_PRECIO[tabla]}` : `${tabla}:${VISTAS_SIN_PRECIO[tabla]}`,
  );
}
