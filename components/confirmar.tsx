"use client";

import { useActionState, useState } from "react";
import type { Resultado } from "@/lib/resultado";
import { clasesBoton } from "./estilos";

/** Botón para algo delicado: el primer toque pregunta, el segundo lo hace. */
export function Confirmar({
  accion,
  pregunta,
  children,
  peligro = true,
}: {
  accion: () => Promise<Resultado>;
  pregunta: string;
  children: React.ReactNode;
  peligro?: boolean;
}) {
  const [seguro, setSeguro] = useState(false);
  const [estado, enviar, enviando] = useActionState(async () => {
    const resultado = await accion();
    setSeguro(false);
    return resultado;
  }, {});
  if (!seguro) {
    return (
      <div>
        <button type="button" onClick={() => setSeguro(true)} className={peligro ? clasesBoton.peligro : clasesBoton.discreto}>
          {children}
        </button>
        {estado.error && (
          <p role="alert" className="text-sm font-medium text-rojo">
            {estado.error}
          </p>
        )}
      </div>
    );
  }
  return (
    <form action={enviar} className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">{pregunta}</span>
      <button disabled={enviando} autoFocus className={`${clasesBoton.peligro} bg-rojo/10`}>
        Sí
      </button>
      <button type="button" onClick={() => setSeguro(false)} className={clasesBoton.secundario}>
        No
      </button>
    </form>
  );
}
