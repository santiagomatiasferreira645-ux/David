"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { borrarProveedores } from "../acciones";

export function BorrarProveedor({ id, empresa, vinculos }: { id: string; empresa: string; vinculos: string }) {
  const router = useRouter();
  const [aviso, setAviso] = useState<string | null>(null);
  const [borrando, empezar] = useTransition();

  if (vinculos) {
    return <p className="text-xs secundario">No se puede borrar porque tiene {vinculos}.</p>;
  }

  return (
    <>
      <button
        type="button"
        disabled={borrando}
        className="boton-secundario px-3 py-1 text-xs text-red-300 hover:border-red-400/60 hover:text-red-300"
        onClick={() => {
          if (!confirm(`¿Borrar a ${empresa} y sus contactos? No se puede deshacer.`)) return;
          empezar(async () => {
            const r = await borrarProveedores([id]);
            if (r.borrados > 0) router.push("/proveedores");
            else setAviso(r.error ?? (r.bloqueados[0] ? `No se borró: ${r.bloqueados[0].motivo}.` : "No se pudo borrar."));
          });
        }}
      >
        {borrando ? "Borrando…" : "Borrar"}
      </button>
      {aviso && <p className="w-full text-xs text-amber-300">{aviso}</p>}
    </>
  );
}
