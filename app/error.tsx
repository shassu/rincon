"use client";

import { clasesBoton } from "@/components/estilos";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md p-8 text-center">
      <h1 className="titular text-3xl">Algo falló</h1>
      <p className="mt-3 mb-6 text-suave">No pudimos cargar esta pantalla. Puede ser un corte momentáneo.</p>
      <button onClick={reset} className={clasesBoton.principal}>
        Probar de nuevo
      </button>
    </main>
  );
}
