import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { FilaCatalogo } from "./catalogo";
import { clienteServidor } from "./supabase/servidor";

// Traducir frases cortas es una tarea simple: Haiku alcanza y es rápido y barato.
const MODELO_TRADUCCION = "claude-haiku-5-5";
const MAXIMO_POR_LLAMADA = 150;

const SISTEMA = `Traducís al español de Argentina descripciones y títulos de catálogos de repuestos de motores diésel marinos e industriales (EMD, Caterpillar, Detroit Diesel, Cummins, Scania, MTU, etc.).

Reglas:
- Desarmá las abreviaturas de los manuales y traducí su significado: "ASM" y "ASSY" son "assembly", o sea "conjunto"; "ASM." o "ASSEM" también. Otras comunes: "BRKT" soporte, "CONN" conexión, "CYL" cilindro, "HSG" carcasa, "LH"/"RH" izquierdo/derecho, "W/" con, "W/O" sin, "SUPT" soporte, "ADPT" adaptador, "VLV" válvula, "MTG" montaje, "STD" estándar, "O/S" sobremedida, "U/S" bajomedida.
- Usá la terminología técnica que usa un mecánico naval argentino: "scavenging" es "barrido", "fuel oil" es "combustible", "lube oil" es "aceite lubricante", "liner" es "camisa", "gasket" es "junta", "seal" es "retén" o "sello", "bearing" es "cojinete" o "rodamiento" según el caso, "injector" es "inyector", "governor" es "regulador", "crankcase" es "cárter", "turbocharger" es "turbo".
- Mantené sin cambios números de parte, medidas, roscas, cantidades, códigos y siglas (EMD, P.L., NPT, O.D., etc.).
- Mantené la puntuación del original (por ejemplo ".." o ","), y el orden "pieza .. detalle" si viene así.
- Si el texto ya está en español o no tiene nada que traducir, devolvelo igual.
- Escribí en minúscula con mayúscula inicial, aunque el original esté todo en mayúsculas.
- Devolvé una traducción por cada texto recibido, con el mismo número.`;

const ESQUEMA = {
  type: "object",
  additionalProperties: false,
  required: ["traducciones"],
  properties: {
    traducciones: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["n", "es"],
        properties: { n: { type: "integer" }, es: { type: "string" } },
      },
    },
  },
} as const;

async function traducirConIA(textos: string[]): Promise<Map<string, string>> {
  const respuesta = await new Anthropic().messages.create({
    model: MODELO_TRADUCCION,
    max_tokens: 16000,
    output_config: { format: { type: "json_schema", schema: ESQUEMA } },
    system: SISTEMA,
    messages: [{ role: "user", content: textos.map((t, i) => `${i + 1}. ${t}`).join("\n") }],
  });
  const salida = new Map<string, string>();
  if (respuesta.stop_reason === "refusal") return salida;
  const texto = respuesta.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text ?? "";
  const datos = JSON.parse(texto) as { traducciones: { n: number; es: string }[] };
  for (const t of datos.traducciones) {
    const original = textos[t.n - 1];
    const es = t.es?.trim();
    if (original && es) salida.set(original, es);
  }
  return salida;
}

// Traducción al español de cada texto: primero la guardada en la base; las que faltan se piden a la IA y se guardan.
// Si algo falla (sin tabla, sin clave de IA), devuelve lo que haya y la página se ve igual, solo sin traducción.
export async function traducciones(textos: string[]): Promise<Map<string, string>> {
  const unicos = Array.from(new Set(textos.map((t) => t?.trim()).filter((t): t is string => !!t)));
  const salida = new Map<string, string>();
  if (!unicos.length) return salida;
  const supabase = clienteServidor();
  try {
    const { data, error } = await supabase.from("catalogo_traducciones").select("texto, es").in("texto", unicos);
    if (error) return salida;
    for (const f of data ?? []) salida.set(f.texto, f.es);
  } catch {
    return salida;
  }
  const faltan = unicos.filter((t) => !salida.has(t)).slice(0, MAXIMO_POR_LLAMADA);
  if (!faltan.length || !process.env.ANTHROPIC_API_KEY) return salida;
  try {
    const nuevas = await traducirConIA(faltan);
    if (nuevas.size) {
      await supabase
        .from("catalogo_traducciones")
        .upsert(Array.from(nuevas, ([texto, es]) => ({ texto, es })), { onConflict: "texto", ignoreDuplicates: true });
      nuevas.forEach((es, texto) => salida.set(texto, es));
    }
  } catch (e) {
    console.error("No se pudo traducir el catálogo", e);
  }
  return salida;
}

// Los textos de las filas que conviene traducir: la descripción y el título de la lista de partes.
export function textosDeFilas(filas: FilaCatalogo[]): string[] {
  return filas.flatMap((f) => [f.descripcion, f.titulo]).filter((t): t is string => !!t?.trim());
}
