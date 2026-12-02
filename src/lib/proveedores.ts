import type { SupabaseClient } from "@supabase/supabase-js";
import type { Proveedor } from "./tipos";

type DatosProveedor = Partial<Omit<Proveedor, "id">> & { empresa: string };

// Inserta un proveedor con el próximo número libre (P0078...). Si ya hay uno con el mismo nombre, devuelve ese.
export async function crearProveedor(supabase: SupabaseClient, datos: DatosProveedor): Promise<{ id?: string; existente?: boolean; error?: string }> {
  const { data: existente } = await supabase.from("proveedores").select("id").ilike("empresa", datos.empresa.replace(/[%_]/g, " ")).maybeSingle();
  if (existente) return { id: existente.id, existente: true };

  for (let intento = 0; intento < 3; intento++) {
    const { data: ultimo } = await supabase.from("proveedores").select("id").like("id", "P%").order("id", { ascending: false }).limit(1).maybeSingle();
    const numero = Number(ultimo?.id?.slice(1) ?? 0) + 1 + intento;
    const id = `P${String(numero).padStart(4, "0")}`;
    const { error } = await supabase.from("proveedores").insert({ ...datos, id });
    if (error?.code === "23505") continue; // otro usuario tomó el mismo id al mismo tiempo
    if (error) return { error: error.message };
    return { id };
  }
  return { error: "No se pudo asignar un número de proveedor. Probá de nuevo." };
}

// Tablas que guardan datos ligados a un proveedor. Si se borra el proveedor, esos datos quedan
// sin proveedor (on delete set null): el precio o presupuesto sigue, pero ya no se sabe de quién era.
// Por eso un proveedor con algo de esto no se deja borrar desde la app.
export const VINCULOS_PROVEEDOR = [
  { tabla: "cotizaciones", uno: "precio", varios: "precios" },
  { tabla: "presupuestos", uno: "presupuesto", varios: "presupuestos" },
  { tabla: "servicios", uno: "servicio", varios: "servicios" },
  { tabla: "stock_articulos", uno: "artículo de stock", varios: "artículos de stock" },
  { tabla: "consultas_pn", uno: "PN consultado", varios: "PN consultados" },
  { tabla: "contactos_realizados", uno: "contacto hecho desde la app", varios: "contactos hechos desde la app" },
] as const;

export type Vinculos = Partial<Record<(typeof VINCULOS_PROVEEDOR)[number]["tabla"], number>>;

// "3 precios y 1 presupuesto". Vacío si no tiene nada.
export function textoVinculos(v: Vinculos | undefined): string {
  if (!v) return "";
  const partes = VINCULOS_PROVEEDOR.filter((x) => (v[x.tabla] ?? 0) > 0).map((x) => {
    const n = v[x.tabla]!;
    return `${n} ${n === 1 ? x.uno : x.varios}`;
  });
  if (partes.length <= 1) return partes.join("");
  return `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}

const POR_PAGINA = 1000;

// Cuenta, por proveedor, cuántos registros tiene en cada tabla vinculada.
// Si se pasan ids, mira sólo esos. Una tabla que todavía no existe en la base se ignora.
export async function vinculosDeProveedores(supabase: SupabaseClient, ids?: string[]): Promise<Map<string, Vinculos>> {
  const mapa = new Map<string, Vinculos>();
  // Con muchos ids la consulta se parte en tandas para no armar una dirección demasiado larga.
  const tandas: (string[] | undefined)[] = ids ? [] : [undefined];
  for (let i = 0; ids && i < ids.length; i += 150) tandas.push(ids.slice(i, i + 150));
  const trabajos = VINCULOS_PROVEEDOR.flatMap(({ tabla }) => tandas.map((tanda) => ({ tabla, tanda })));
  await Promise.all(
    trabajos.map(async ({ tabla, tanda }) => {
      for (let desde = 0; desde < 200_000; desde += POR_PAGINA) {
        let consulta = supabase.from(tabla).select("proveedor_id").not("proveedor_id", "is", null);
        if (tanda) consulta = consulta.in("proveedor_id", tanda);
        const { data, error } = await consulta.order("proveedor_id").range(desde, desde + POR_PAGINA - 1);
        if (error) {
          if (error.code === "42P01" || error.code === "PGRST205") return; // la tabla no existe en esta base
          throw new Error(`No se pudo revisar ${tabla}: ${error.message}`);
        }
        for (const fila of (data ?? []) as { proveedor_id: string }[]) {
          const v = mapa.get(fila.proveedor_id) ?? {};
          v[tabla] = (v[tabla] ?? 0) + 1;
          mapa.set(fila.proveedor_id, v);
        }
        if (!data || data.length < POR_PAGINA) return;
      }
    }),
  );
  return mapa;
}

// Trae todos los proveedores (de a 1000, que es el tope por consulta de Supabase).
// q busca en empresa, marcas y productos; pais filtra exacto.
export async function todosLosProveedores(supabase: SupabaseClient, filtro: { q?: string; pais?: string } = {}): Promise<Proveedor[]> {
  const todos: Proveedor[] = [];
  const q = filtro.q?.trim().replace(/[%,()*]/g, "");
  for (let desde = 0; desde < 100_000; desde += POR_PAGINA) {
    let consulta = supabase.from("proveedores").select("*");
    if (q) consulta = consulta.or(`empresa.ilike.%${q}%,marcas.ilike.%${q}%,productos.ilike.%${q}%`);
    if (filtro.pais) consulta = consulta.eq("pais", filtro.pais);
    const { data, error } = await consulta.order("empresa").order("id").range(desde, desde + POR_PAGINA - 1);
    if (error) throw new Error(error.message);
    todos.push(...((data ?? []) as Proveedor[]));
    if (!data || data.length < POR_PAGINA) break;
  }
  return todos;
}
