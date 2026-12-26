"use client";

import { useEffect, useRef } from "react";

/** Panel que se abre al costado, o desde abajo en el celular, sin perder de vista la grilla. */
export function Lateral({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="titulo-lateral"
      onClose={cerrar}
      // Un toque afuera, sobre el fondo, también cierra.
      onPointerDown={(e) => e.target === e.currentTarget && cerrar()}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-white text-tinta backdrop:bg-tinta/40 sm:inset-y-0 sm:right-0 sm:left-auto sm:h-dvh sm:max-h-none sm:w-[27rem] sm:rounded-none sm:rounded-l-3xl"
    >
      <div className="p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 id="titulo-lateral" className="titular text-2xl">
            {titulo}
          </h2>
          <button type="button" onClick={cerrar} aria-label="Cerrar" className="-mt-2 -mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl hover:bg-fondo">
            <svg viewBox="0 0 24 24" className="size-5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
