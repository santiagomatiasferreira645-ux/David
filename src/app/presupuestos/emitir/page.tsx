import { notFound } from "next/navigation";
import { leerClientes } from "@/lib/clientes-presupuesto-datos";
import { esMembrete, esModelo, nuevoPresupuesto, numeroSiguiente } from "@/lib/presupuesto-emitido";
import { leerEmitido, nombresClientes, numerosUsados } from "@/lib/presupuesto-emitido-datos";
import { FormularioEmitir } from "./formulario";

// Emitir presupuesto con membrete de DAYSA o Técnica Naval: repuestos, repuestos + mano de obra / logística, o servicios.
// Con ?id= se abre uno ya guardado para corregirlo o volver a enviarlo.
export default async function Emitir({ searchParams }: { searchParams: { id?: string; membrete?: string; modelo?: string } }) {
  const [usados, base, anteriores] = await Promise.all([numerosUsados(), leerClientes(), nombresClientes()]);
  let inicial;
  if (searchParams.id) {
    inicial = await leerEmitido(Number(searchParams.id));
    if (!inicial) notFound();
  } else {
    const membrete = esMembrete(searchParams.membrete) ? searchParams.membrete : "daysa";
    const nuevo = nuevoPresupuesto(membrete, esModelo(searchParams.modelo) ? searchParams.modelo : "repuestos");
    inicial = { ...nuevo, numero: numeroSiguiente(usados[membrete], membrete, nuevo.fecha) };
  }
  return (
    <FormularioEmitir key={inicial.id ?? "nuevo"} inicial={inicial} usados={usados} clientes={base.clientes} anteriores={anteriores} faltaClientes={base.falta} />
  );
}
