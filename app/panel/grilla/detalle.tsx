"use client";

import Link from "next/link";
import { useState } from "react";
import { Confirmar } from "@/components/confirmar";
import { clasesBoton } from "@/components/estilos";
import { fechaLarga } from "@/lib/fechas";
import { categoria, hora, pesos, TIPOS_TURNO } from "@/lib/formato";
import { mostrarTelefono } from "@/lib/telefono";
import { cancelarTurno } from "./acciones";
import { FormularioTurno } from "./formulario";
import type { Configuracion, Turno } from "./tipos";

type Props = Configuracion & {
  turno: Turno;
  turnos: Turno[];
  hoy: string;
  listo: (mensaje: string, dia?: string) => void;
};

export function DetalleTurno({ turno, turnos, hoy, listo, ...config }: Props) {
  const [editando, setEditando] = useState(false);
  if (editando) return <FormularioTurno turno={turno} turnos={turnos} hoy={hoy} listo={listo} {...config} />;

  const { socio } = turno;
  const telefono = socio?.telefono ?? turno.telefono;
  const cancha = config.canchas.find((c) => c.id === turno.cancha_id)?.nombre;
  const cancelar = (siguientes: boolean) => async () => {
    const resultado = await cancelarTurno(turno.id, siguientes);
    if (resultado.ok) listo(resultado.ok);
    return resultado;
  };

  return (
    <div className="grid gap-5">
      <div>
        <p className="titular text-4xl">
          {hora(turno.inicio_min)} a {hora(turno.fin_min)}
        </p>
        <p className="mt-2 text-suave">
          {fechaLarga(turno.fecha)} · {cancha}
        </p>
        <p className="mt-1 text-suave">
          {TIPOS_TURNO[turno.tipo]}
          {turno.turno_fijo_id && ", se repite todas las semanas"}
        </p>
      </div>

      {turno.precio !== null && turno.sena !== null && (
        <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-fondo p-4">
          <div>
            <dt className="text-sm text-suave">Precio</dt>
            <dd className="titular mt-1 text-2xl">{pesos(turno.precio)}</dd>
          </div>
          <div>
            <dt className="text-sm text-suave">Seña</dt>
            <dd className="titular mt-1 text-2xl">{pesos(turno.sena)}</dd>
          </div>
        </dl>
      )}

      {(telefono || socio) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {telefono && <p className="font-semibold tabular-nums">{mostrarTelefono(telefono)}</p>}
            {socio && (
              <Link href={`/panel/socios/${socio.id}`} className="text-sm underline underline-offset-4">
                Ver ficha{socio.categoria ? ` (${categoria(socio.categoria)})` : ""}
              </Link>
            )}
          </div>
          {telefono && (
            <a href={`https://wa.me/${telefono.slice(1)}`} target="_blank" rel="noreferrer" className={clasesBoton.secundario}>
              WhatsApp
            </a>
          )}
        </div>
      )}
      {turno.nota && <p className="rounded-2xl bg-fondo p-4 whitespace-pre-line">{turno.nota}</p>}

      {turno.fecha >= hoy && (
        <div className="grid justify-items-start gap-2 border-t border-linea pt-5">
          <button type="button" onClick={() => setEditando(true)} className={clasesBoton.secundario}>
            Cambiar o mover
          </button>
          <Confirmar accion={cancelar(false)} pregunta="¿Liberar la cancha?">
            {turno.turno_fijo_id ? "Cancelar solo esta fecha" : "Cancelar turno"}
          </Confirmar>
          {turno.turno_fijo_id && (
            <Confirmar accion={cancelar(true)} pregunta="¿Terminar el turno fijo?">
              Cancelar esta fecha y todas las que siguen
            </Confirmar>
          )}
        </div>
      )}
    </div>
  );
}
