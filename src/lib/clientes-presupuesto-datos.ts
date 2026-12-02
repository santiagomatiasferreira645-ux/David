import "server-only";
import { COLUMNAS_CLIENTE, deFila, validarCliente, type ClientePresupuesto, type FilaCliente } from "@/lib/clientes-presupuesto";
import { clienteServidor } from "@/lib/supabase/servidor";

// Todos los clientes, por nombre. Si la tabla todavía no existe o le faltan columnas, devuelve el aviso para correr 0015.
export async function leerClientes(): Promise<{ clientes: ClientePresupuesto[]; falta?: string }> {
  const { data, error } = await clienteServidor().from("clientes").select(COLUMNAS_CLIENTE).order("empresa").limit(5000);
  if (error) return { clientes: [], falta: "Falta preparar la base de clientes: ejecutá en Supabase la migración 0015_clientes_presupuestos.sql." };
  return { clientes: ((data ?? []) as FilaCliente[]).map(deFila) };
}

// Alta (sin id) o edición. Devuelve el cliente como quedó guardado.
export async function guardarCliente(c: ClientePresupuesto): Promise<{ cliente: ClientePresupuesto } | { error: string }> {
  const v = validarCliente(c);
  if (!v.ok) return { error: v.error };
  const supabase = clienteServidor();
  const consulta = c.id
    ? supabase.from("clientes").update(v.fila).eq("id", c.id)
    : supabase.from("clientes").insert({ ...v.fila, origen: "Emitir presupuesto" });
  const { data, error } = await consulta.select(COLUMNAS_CLIENTE).single();
  if (error || !data) return { error: mensaje(error?.message ?? "No se pudo guardar el cliente.") };
  return { cliente: deFila(data as FilaCliente) };
}

const mensaje = (m: string) =>
  /does not exist|could not find|schema cache|null value in column "id"/i.test(m)
    ? "Falta preparar la base de clientes: ejecutá en Supabase la migración 0015_clientes_presupuestos.sql."
    : m;
