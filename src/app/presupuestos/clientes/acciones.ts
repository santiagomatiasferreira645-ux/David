"use server";

import { revalidatePath } from "next/cache";
import { type ClientePresupuesto } from "@/lib/clientes-presupuesto";
import { guardarCliente } from "@/lib/clientes-presupuesto-datos";

export async function guardarClienteAccion(c: ClientePresupuesto): Promise<{ cliente: ClientePresupuesto } | { error: string }> {
  const r = await guardarCliente(c);
  if ("cliente" in r) {
    revalidatePath("/presupuestos/clientes");
    revalidatePath("/presupuestos/emitir");
  }
  return r;
}
