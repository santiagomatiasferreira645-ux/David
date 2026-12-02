import "server-only";
import Anthropic from "@anthropic-ai/sdk";

export const MODELO_IA = "claude-opus-5-5";

export type SugerenciaIA = {
  empresa: string;
  pais: string;
  ciudad: string | null;
  web: string | null;
  email: string | null;
  telefono: string | null;
  whatsapp: string | null;
  tipo: string;
  lista_el_pn: boolean;
  motivo: string;
  fuente: string;
};

const TIPOS = ["Distribuidor oficial", "Distribuidor", "Especialista aftermarket", "Fabricante", "Usados / reacondicionados", "Marketplace"];

const texto = { type: "string" } as const;
const opcional = { type: ["string", "null"] } as const;

// La IA entrega el resultado llamando a esta herramienta; strict garantiza que los datos respeten el esquema.
const ENTREGAR: Anthropic.Beta.BetaTool = {
  name: "entregar_proveedores",
  description: "Entrega la lista final de proveedores encontrados. Llamala una sola vez, al terminar de buscar.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["proveedores"],
    properties: {
      proveedores: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["empresa", "pais", "ciudad", "web", "email", "telefono", "whatsapp", "tipo", "lista_el_pn", "motivo", "fuente"],
          properties: {
            empresa: texto,
            pais: { ...texto, description: "País en castellano: USA, Brasil, Argentina, China, India, Bangladesh, Alemania..." },
            ciudad: opcional,
            web: opcional,
            email: { ...opcional, description: "Solo si figura en la fuente. Nunca inventar." },
            telefono: { ...opcional, description: "Formato internacional con +, solo si figura en la fuente." },
            whatsapp: { ...opcional, description: "Número de WhatsApp con +, solo si la fuente dice que es WhatsApp." },
            tipo: { type: "string", enum: TIPOS },
            lista_el_pn: { type: "boolean", description: "true si la fuente muestra este PN exacto (o su equivalente)." },
            motivo: { ...texto, description: "Una frase en castellano: por qué sirve para este repuesto." },
            fuente: { ...texto, description: "URL donde se verificó la información." },
          },
        },
      },
    },
  },
};

const SISTEMA = `Sos el asistente de compras de un grupo de empresas de servicios navales de Sudamérica (DAYSA, Técnica Naval y Servicios, SPES Supplier). Buscan repuestos de motores marinos y cajas reductoras por número de parte (PN) y marca.

Tu tarea: buscar en la web proveedores alternativos que puedan vender el repuesto pedido y entregarlos con la herramienta entregar_proveedores.

Criterio:
- Primero, empresas que muestren el PN exacto en su catálogo o tienda (o un número equivalente/supersedido). Después, distribuidores oficiales y especialistas en repuestos de esa marca y ese tipo de motor o reductor. También sirven los que venden usados o reacondicionados.
- Países de compra habituales: USA, Brasil, Argentina, China, India, Bangladesh, resto de América y Europa.
- No incluyas las empresas de la lista "ya están en nuestra base".
- Los datos de contacto tienen que salir de la web oficial de la empresa o de la fuente citada. Si no los encontrás, dejalos en null; nunca los inventes.
- Hasta 8 proveedores, los más útiles primero. Si no encontrás ninguno confiable, entregá la lista vacía.`;

export async function buscarProveedoresIA(args: {
  pn: string;
  marca: string;
  cantidad: number | null;
  conocidos: string[];
}): Promise<{ proveedores: SugerenciaIA[]; diagnostico: DiagnosticoIA }> {
  // Vercel corta la función a los 60 s: se deja margen para devolver un mensaje claro en vez de un corte mudo.
  const limite = Date.now() + 52_000;
  const client = new Anthropic({ maxRetries: 1 });
  const pedido =
    `Repuesto: PN ${args.pn}${args.marca ? `, marca ${args.marca}` : ""}, cantidad ${args.cantidad ?? 1}.\n` +
    `Ya están en nuestra base (no repetir): ${args.conocidos.length ? args.conocidos.join("; ") : "ninguno"}.`;

  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: pedido }];

  // La búsqueda web corre del lado de Anthropic; si se pausa (pause_turn) se reenvía para que continúe.
  // Si la IA termina sin llamar a entregar_proveedores (por ejemplo, escribe la lista como texto), se le pide una vez que la entregue.
  const erroresBusqueda = new Set<string>();
  let busquedasOk = 0;
  let pedidoEntrega = false;
  const diag = (fin: string, texto = ""): DiagnosticoIA => ({
    fin,
    busquedas: busquedasOk,
    errores: [...erroresBusqueda],
    texto: texto.replace(/\s+/g, " ").trim().slice(0, 400),
  });
  let ultimoFin = "";
  let ultimoTexto = "";
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    const restante = limite - Date.now();
    if (restante < 5_000) throw new Anthropic.APIConnectionTimeoutError();
    const respuesta = await client.beta.messages.create(
      {
        model: MODELO_IA,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low" },
        system: SISTEMA,
        tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 5 }, ENTREGAR],
        messages,
      },
      { timeout: restante },
    );

    for (const b of respuesta.content) {
      if (b.type !== "web_search_tool_result") continue;
      if (Array.isArray(b.content)) busquedasOk++;
      else erroresBusqueda.add(b.content.error_code);
    }

    ultimoFin = respuesta.stop_reason ?? "";
    ultimoTexto = respuesta.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join(" ");
    if (respuesta.stop_reason === "refusal") {
      const categoria = respuesta.stop_details?.category ?? "sin categoría";
      return { proveedores: [], diagnostico: diag(`refusal (${categoria})`, ultimoTexto) };
    }
    const entrega = respuesta.content.find(
      (b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use" && b.name === ENTREGAR.name,
    );
    if (entrega) {
      const proveedores = ((entrega.input as { proveedores?: SugerenciaIA[] }).proveedores ?? []).slice(0, 8);
      return { proveedores, diagnostico: diag("entregó la lista", ultimoTexto) };
    }

    if (busquedasOk === 0 && erroresBusqueda.size > 0) throw new ErrorBusquedaWeb([...erroresBusqueda]);

    messages.push({ role: "assistant", content: respuesta.content });
    if (respuesta.stop_reason === "pause_turn") continue;
    if (pedidoEntrega) break;
    pedidoEntrega = true;
    messages.push({
      role: "user",
      content: "Entregá ahora el resultado llamando a entregar_proveedores, con los proveedores que encontraste (o la lista vacía).",
    });
  }
  const diagnostico = diag(`no entregó la lista (${ultimoFin || "sin respuesta"})`, ultimoTexto);
  console.warn("Búsqueda con IA sin entrega:", { pn: args.pn, ...diagnostico });
  return { proveedores: [], diagnostico };
}

// Qué pasó en la búsqueda, para mostrarlo cuando no hay resultados y poder entender por qué.
export type DiagnosticoIA = { fin: string; busquedas: number; errores: string[]; texto: string };

// La búsqueda web de Anthropic respondió con error en todas las consultas.
export class ErrorBusquedaWeb extends Error {
  constructor(readonly codigos: string[]) {
    super(`Búsqueda web con error: ${codigos.join(", ")}`);
  }
}

// Traduce el error de la API a un mensaje que diga qué pasó y qué hacer, en vez de un "falló" genérico.
export function explicarErrorIA(e: unknown): string {
  if (e instanceof ErrorBusquedaWeb) {
    return e.codigos.includes("too_many_requests")
      ? "La búsqueda web de la IA está recibiendo demasiados pedidos. Probá de nuevo en unos minutos."
      : "La búsqueda web de la IA no está disponible en este momento. Probá de nuevo en unos minutos.";
  }
  const detalle = e instanceof Anthropic.APIError ? String(e.message ?? "").toLowerCase() : "";
  if (e instanceof Anthropic.APIConnectionTimeoutError) {
    return "La búsqueda con IA tardó más de lo que permite el servidor (60 s). Probá de nuevo.";
  }
  if (e instanceof Anthropic.AuthenticationError) {
    return "La clave de IA (ANTHROPIC_API_KEY) cargada en Vercel no es válida o fue revocada. Hay que crear una nueva en platform.claude.com y reemplazarla en Vercel.";
  }
  if (e instanceof Anthropic.PermissionDeniedError) {
    return "La cuenta de Anthropic no tiene permiso para esta búsqueda. Revisá en platform.claude.com que la búsqueda web esté habilitada y que la clave tenga acceso al modelo.";
  }
  if (e instanceof Anthropic.RateLimitError) {
    return "Se alcanzó el límite de uso de la cuenta de Anthropic. Probá de nuevo en unos minutos.";
  }
  if (e instanceof Anthropic.BadRequestError) {
    if (detalle.includes("credit balance")) {
      return "La cuenta de Anthropic se quedó sin crédito. Hay que cargar saldo en platform.claude.com > Billing.";
    }
    if (detalle.includes("web search") || detalle.includes("web_search")) {
      return "La búsqueda web no está habilitada en la cuenta de Anthropic. Activala en platform.claude.com > Settings > Privacy.";
    }
    return `La API de IA rechazó el pedido: ${e.message}`;
  }
  if (e instanceof Anthropic.APIConnectionError) {
    return "No se pudo conectar con el servicio de IA. Probá de nuevo en unos minutos.";
  }
  if (e instanceof Anthropic.APIError && (e.status ?? 0) >= 500) {
    return "El servicio de IA está saturado o con problemas. Probá de nuevo en unos minutos.";
  }
  return "La búsqueda con IA falló. Probá de nuevo en unos minutos.";
}
