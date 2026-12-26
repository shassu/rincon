"use client";

import { useEffect, useState } from "react";
import { clasesBoton } from "@/components/estilos";
import { Campo } from "@/components/formulario";
import { categoria } from "@/lib/formato";
import { mostrarTelefono } from "@/lib/telefono";
import { buscarSocios } from "./acciones";
import type { SocioBreve } from "./tipos";

/** A nombre de quién: se elige un socio de la lista, o queda el nombre suelto con su celular. */
export function ElegirSocio({ inicial, nombre, telefono }: { inicial: SocioBreve | null; nombre: string; telefono: string }) {
  const [socio, setSocio] = useState(inicial);
  const [texto, setTexto] = useState(nombre);
  const [encontrados, setEncontrados] = useState<{ q: string; socios: SocioBreve[] }>({ q: "", socios: [] });
  const q = texto.trim();

  useEffect(() => {
    if (socio || q.length < 2) return;
    let vigente = true;
    const espera = setTimeout(async () => {
      const socios = await buscarSocios(q);
      if (vigente) setEncontrados({ q, socios });
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [q, socio]);

  if (socio) {
    return (
      <div>
        <p className="mb-1.5 text-sm font-semibold">A nombre de</p>
        <input type="hidden" name="socio" value={socio.id} />
        <input type="hidden" name="nombre" value="" />
        <div className="flex items-center justify-between gap-3 rounded-xl border border-linea py-1 pr-1 pl-4">
          <span className="min-w-0">
            <span className="block truncate font-semibold">
              {socio.nombre} {socio.apellido}
            </span>
            <span className="block text-sm text-suave tabular-nums">
              {mostrarTelefono(socio.telefono)}
              {socio.categoria && ` · ${categoria(socio.categoria)}`}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              setSocio(null);
              setTexto("");
            }}
            className={clasesBoton.discreto}
          >
            Cambiar
          </button>
        </div>
      </div>
    );
  }

  const lista = q.length >= 2 && encontrados.q ? encontrados.socios : [];
  return (
    <div className="grid gap-3">
      <Campo
        nombre="nombre"
        etiqueta="A nombre de"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        autoComplete="off"
        placeholder="Buscá un socio o escribí un nombre"
      />
      {lista.length > 0 && (
        <ul aria-label="Socios que coinciden" className="divide-y divide-linea overflow-hidden rounded-xl border border-linea">
          {lista.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setSocio(s)}
                className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 px-4 py-2 text-left -outline-offset-3 hover:bg-fondo"
              >
                <span className="truncate font-semibold">
                  {s.nombre} {s.apellido}
                </span>
                <span className="shrink-0 text-sm text-suave tabular-nums">{mostrarTelefono(s.telefono)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Campo nombre="telefono" etiqueta="Celular (opcional)" type="tel" defaultValue={telefono} ayuda="Si no es socio, para poder avisarle." />
    </div>
  );
}
