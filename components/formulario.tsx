"use client";

import { createContext, startTransition, useActionState, useContext, useId, type ReactNode } from "react";
import type { Resultado } from "@/lib/resultado";
import { clasesBoton, clasesEntrada } from "./estilos";

const Contexto = createContext<{ estado: Resultado; enviando: boolean }>({ estado: {}, enviando: false });

export function Formulario({
  accion,
  children,
  className = "",
}: {
  accion: (previo: Resultado, datos: FormData) => Promise<Resultado>;
  children: ReactNode;
  className?: string;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  return (
    <form
      className={className}
      noValidate
      // Con onSubmit y no con action: React vacía el formulario después de una action,
      // y si algo estaba mal habría que cargar todo de nuevo.
      onSubmit={(e) => {
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        startTransition(() => enviar(datos));
      }}
    >
      <Contexto value={{ estado, enviando }}>{children}</Contexto>
    </form>
  );
}

export function Aviso() {
  const { estado, enviando } = useContext(Contexto);
  if (enviando) return null;
  const mensaje = estado.error ?? (estado.campos ? "Revisá los campos marcados." : estado.ok);
  if (!mensaje) return null;
  const mal = !estado.ok;
  return (
    <p
      role={mal ? "alert" : "status"}
      className={`rounded-xl px-4 py-3 text-sm font-medium ${mal ? "bg-rojo/10 text-rojo" : "bg-verde/10 text-verde"}`}
    >
      {mensaje}
    </p>
  );
}

export function Enviar({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { enviando } = useContext(Contexto);
  return (
    <button type="submit" disabled={enviando} className={`${clasesBoton.principal} ${className}`}>
      {enviando ? "Un momento…" : children}
    </button>
  );
}

type PropsCampo = { nombre: string; etiqueta: string; ayuda?: ReactNode; className?: string };

function Envoltorio({
  nombre,
  etiqueta,
  ayuda,
  className = "",
  children,
}: PropsCampo & { children: (props: { id: string; name: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode }) {
  const id = useId();
  const error = useContext(Contexto).estado.campos?.[nombre];
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {etiqueta}
      </label>
      {children({
        id,
        name: nombre,
        "aria-describedby": error || ayuda ? `${id}-nota` : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {(error || ayuda) && (
        <p id={`${id}-nota`} className={`mt-1.5 text-sm ${error ? "font-medium text-rojo" : "text-suave"}`}>
          {error ?? ayuda}
        </p>
      )}
    </div>
  );
}

export function Campo({
  nombre,
  etiqueta,
  ayuda,
  className,
  ...input
}: PropsCampo & Omit<React.ComponentProps<"input">, "name" | "id" | "className">) {
  return (
    <Envoltorio {...{ nombre, etiqueta, ayuda, className }}>
      {(props) => <input {...input} {...props} className={clasesEntrada} />}
    </Envoltorio>
  );
}

export function Selector({
  nombre,
  etiqueta,
  ayuda,
  className,
  children,
  ...select
}: PropsCampo & Omit<React.ComponentProps<"select">, "name" | "id" | "className">) {
  return (
    <Envoltorio {...{ nombre, etiqueta, ayuda, className }}>
      {(props) => (
        <select {...select} {...props} className={clasesEntrada}>
          {children}
        </select>
      )}
    </Envoltorio>
  );
}

export function Interruptor({
  nombre,
  etiqueta,
  ayuda,
  marcado,
}: {
  nombre: string;
  etiqueta: string;
  ayuda?: string;
  marcado: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-fondo px-4 py-3">
      <span>
        <span className="block text-sm font-semibold">{etiqueta}</span>
        {ayuda && <span className="block text-sm text-suave">{ayuda}</span>}
      </span>
      <input type="checkbox" name={nombre} defaultChecked={marcado} className="interruptor" />
    </label>
  );
}
