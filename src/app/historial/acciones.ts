"use server";

import { revalidatePath } from "next/cache";
import { clienteServidor } from "@/lib/supabase/servidor";
import { ESTADOS_BUSQUEDA } from "@/lib/tipos";

export async function guardarBusqueda(form: FormData) {
  const id = Number(form.get("id"));
  const txt = (k: string) => String(form.get(k) ?? "").trim() || null;
  const pn = txt("pn");
  if (!id || !pn) return;
  const cantTxt = txt("cantidad")?.replace(",", ".");
  const cantidad = cantTxt && Number.isFinite(Number(cantTxt)) ? Number(cantTxt) : null;
  const estado = txt("estado");
  const datos: Record<string, unknown> = { pn, marca: txt("marca"), cantidad, cliente: txt("cliente") };
  if ((ESTADOS_BUSQUEDA as readonly string[]).includes(estado ?? "")) datos.estado = estado;
  const { error } = await clienteServidor().from("busquedas").update(datos).eq("id", id);
  if (error) throw error;
  revalidatePath("/historial");
}

export async function borrarBusqueda(form: FormData) {
  const id = Number(form.get("id"));
  if (!id) return;
  const { error } = await clienteServidor().from("busquedas").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/historial");
}
