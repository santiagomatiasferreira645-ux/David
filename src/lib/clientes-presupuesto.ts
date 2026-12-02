// Clientes de "Emitir presupuesto" (tabla clientes, migración 0015): los datos que se completan solos en el presupuesto.
// Sin dependencias del servidor: lo usan el formulario y los tests.

export type ClientePresupuesto = {
  id: string;
  empresa: string; // "Señores"
  atencion: string; // At. (persona o embarcación)
  plazo_pago: string; // columna condicion_pago: "30 días de fecha factura"
  lugar_entrega: string;
  contacto: string; // a quién se le manda
  telefono: string;
  email: string;
  ruc: string;
  notas: string;
};

export const COLUMNAS_CLIENTE = "id, empresa, atencion, condicion_pago, lugar_entrega, contacto, telefono, email, ruc, notas";

export type FilaCliente = Partial<Record<"atencion" | "condicion_pago" | "lugar_entrega" | "contacto" | "telefono" | "email" | "ruc" | "notas", string | null>> & {
  id: string;
  empresa: string;
};

export const deFila = (f: FilaCliente): ClientePresupuesto => ({
  id: f.id,
  empresa: f.empresa ?? "",
  atencion: f.atencion ?? "",
  plazo_pago: f.condicion_pago ?? "",
  lugar_entrega: f.lugar_entrega ?? "",
  contacto: f.contacto ?? "",
  telefono: f.telefono ?? "",
  email: f.email ?? "",
  ruc: f.ruc ?? "",
  notas: f.notas ?? "",
});

export const clienteVacio = (empresa = ""): ClientePresupuesto => ({
  id: "",
  empresa,
  atencion: "",
  plazo_pago: "",
  lugar_entrega: "",
  contacto: "",
  telefono: "",
  email: "",
  ruc: "",
  notas: "",
});

// Revisa y limpia antes de guardar; devuelve la fila para la base (sin id si es nuevo: lo pone la base).
export function validarCliente(c: ClientePresupuesto): { ok: true; fila: Record<string, string | null> } | { ok: false; error: string } {
  const t = (s: unknown) => (typeof s === "string" ? s.trim() : "");
  const empresa = t(c?.empresa);
  if (!empresa) return { ok: false, error: "Falta el nombre del cliente." };
  const email = t(c.email);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "El mail no parece válido." };
  const v = (s: unknown) => t(s) || null;
  return {
    ok: true,
    fila: {
      empresa,
      atencion: v(c.atencion),
      condicion_pago: v(c.plazo_pago),
      lugar_entrega: v(c.lugar_entrega),
      contacto: v(c.contacto),
      telefono: v(c.telefono),
      email: email || null,
      ruc: v(c.ruc),
      notas: v(c.notas),
    },
  };
}

// Sin tildes ni mayúsculas, para buscar "tecnica" y encontrar "Técnica".
export const sinTildes = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

// Filtra el desplegable: todas las palabras escritas tienen que estar en el nombre, el contacto, la persona o el RUC.
// Primero los que empiezan con lo escrito.
export function filtrarClientes(lista: ClientePresupuesto[], texto: string, max = 50): ClientePresupuesto[] {
  const palabras = sinTildes(texto).split(/\s+/).filter(Boolean);
  if (!palabras.length) return lista.slice(0, max);
  const q = palabras.join(" ");
  return lista
    .map((c) => ({ c, nombre: sinTildes(c.empresa), todo: sinTildes([c.empresa, c.atencion, c.contacto, c.ruc, c.id].join(" ")) }))
    .filter((x) => palabras.every((p) => x.todo.includes(p)))
    .sort((a, b) => Number(b.nombre.startsWith(q)) - Number(a.nombre.startsWith(q)) || a.nombre.localeCompare(b.nombre, "es"))
    .slice(0, max)
    .map((x) => x.c);
}
