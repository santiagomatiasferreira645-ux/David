import { headers } from "next/headers";
import { ENCABEZADO_SIN_PRECIOS } from "./permisos-base";

export { ENCABEZADO_SIN_PRECIOS, RUTAS_CON_PRECIOS, VISTAS_SIN_PRECIO, selectSinPrecios } from "./permisos-base";

// true si el usuario con sesión es "sin precios" (ver permisos-base.ts). La base ya no le devuelve precios;
// esto es para no mostrarle columnas, botones ni campos de precio.
export function sinPrecios(): boolean {
  try {
    return headers().get(ENCABEZADO_SIN_PRECIOS) === "1";
  } catch {
    return false;
  }
}
