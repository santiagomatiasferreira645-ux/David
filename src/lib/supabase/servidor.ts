import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";
import { VISTAS_SIN_PRECIO, selectSinPrecios, sinPrecios } from "../permisos";

export function clienteServidor() {
  const cliente = clienteConSesion();
  return sinPrecios() ? conVistasSinPrecio(cliente) : cliente;
}

// Para los usuarios sin precios: .from("stock_articulos") pasa a leer y escribir en la vista sin precios,
// y las tablas embebidas en los select también. La base igual les bloquea las tablas con precios.
function conVistasSinPrecio(cliente: ReturnType<typeof clienteConSesion>): ReturnType<typeof clienteConSesion> {
  return new Proxy(cliente, {
    get(destino, prop, receptor) {
      if (prop !== "from") return Reflect.get(destino, prop, receptor);
      return (tabla: string) => {
        const consulta = destino.from(VISTAS_SIN_PRECIO[tabla] ?? tabla);
        const select = consulta.select.bind(consulta);
        consulta.select = ((columnas?: string, opciones?: Parameters<typeof select>[1]) =>
          select(columnas === undefined ? undefined : selectSinPrecios(columnas), opciones)) as typeof select;
        return consulta;
      };
    },
  });
}

function clienteConSesion() {
  const cookieStore = cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Llamado desde un Server Component: la sesión la refresca el middleware.
        }
      },
    },
  });
}
