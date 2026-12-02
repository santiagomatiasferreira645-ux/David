"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { textoVinculos, vinculosDeProveedores } from "@/lib/proveedores";
import { clienteServidor } from "@/lib/supabase/servidor";

export async function guardarProveedor(form: FormData) {
  const id = String(form.get("id") ?? "");
  const txt = (k: string) => String(form.get(k) ?? "").trim() || null;
  const empresa = txt("empresa");
  if (!id || !empresa) return;
  const { error } = await clienteServidor()
    .from("proveedores")
    .update({
      empresa,
      pais: txt("pais"),
      ciudad: txt("ciudad"),
      marcas: txt("marcas"),
      tipo: txt("tipo"),
      web: txt("web"),
      idioma: txt("idioma"),
      productos: txt("productos"),
      notas: txt("notas"),
      actualizado_en: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) redirect(`/proveedores/${id}/editar?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/proveedores");
  revalidatePath(`/proveedores/${id}`);
  redirect(`/proveedores/${id}`);
}

export type ResultadoBorrado = {
  borrados: number;
  bloqueados: { id: string; empresa: string; motivo: string }[];
  error?: string;
};

// Borra los proveedores pedidos, salvo los que tienen precios, presupuestos u otros datos ligados:
// esos se saltean y se devuelven en "bloqueados" con el motivo. Sus contactos se borran con ellos.
export async function borrarProveedores(ids: string[]): Promise<ResultadoBorrado> {
  const pedidos = [...new Set(ids.filter((x) => typeof x === "string" && x))];
  if (pedidos.length === 0) return { borrados: 0, bloqueados: [] };
  const supabase = clienteServidor();

  let vinculos;
  try {
    vinculos = await vinculosDeProveedores(supabase, pedidos);
  } catch (e) {
    return { borrados: 0, bloqueados: [], error: e instanceof Error ? e.message : String(e) };
  }

  const bloqueadosIds = pedidos.filter((id) => textoVinculos(vinculos.get(id)));
  const bloqueados: ResultadoBorrado["bloqueados"] = [];
  for (let i = 0; i < bloqueadosIds.length; i += 150) {
    const { data } = await supabase.from("proveedores").select("id, empresa").in("id", bloqueadosIds.slice(i, i + 150));
    for (const p of (data ?? []) as { id: string; empresa: string }[]) {
      bloqueados.push({ id: p.id, empresa: p.empresa, motivo: `tiene ${textoVinculos(vinculos.get(p.id))}` });
    }
  }

  const aBorrar = pedidos.filter((id) => !bloqueadosIds.includes(id));
  let borrados = 0;
  for (let i = 0; i < aBorrar.length; i += 150) {
    const { error, count } = await supabase.from("proveedores").delete({ count: "exact" }).in("id", aBorrar.slice(i, i + 150));
    if (error) {
      revalidatePath("/proveedores");
      return { borrados, bloqueados, error: error.message };
    }
    borrados += count ?? 0;
  }
  revalidatePath("/proveedores");
  return { borrados, bloqueados };
}
