"use client";

import { useEffect, useState } from "react";
import { Aviso, Campo, Enviar, Formulario, Interruptor, Selector } from "@/components/formulario";
import { diaSemana, sumarDias } from "@/lib/fechas";
import { hora, pesos, TIPOS_TURNO } from "@/lib/formato";
import type { TipoTurno } from "@/lib/supabase/tipos";
import { mostrarTelefono } from "@/lib/telefono";
import { cargarTurno, cotizarTurno, editarTurno, type ResultadoTurno } from "./acciones";
import { ElegirSocio } from "./socio";
import type { CanchaBreve, Configuracion, Lugar, Turno } from "./tipos";

const BLOQUEOS: TipoTurno[] = ["clase", "torneo", "otro"];
const DURACION_HABITUAL = 90;
const DURACION_CLASE = 60;

type Props = Configuracion & {
  turnos: Turno[];
  hoy: string;
  listo: (mensaje: string, dia?: string) => void;
} & ({ lugar: Lugar; turno?: undefined } | { turno: Turno; lugar?: undefined });

export function FormularioTurno({ lugar, turno, turnos, hoy, listo, canchas, horarios, tarifas, intervalo }: Props) {
  const [tipo, setTipo] = useState<TipoTurno>(turno?.tipo ?? "partido");
  const [elegidas, setElegidas] = useState([turno?.cancha_id ?? lugar!.cancha]);
  const [fecha, setFecha] = useState(turno?.fecha ?? lugar!.fecha);
  const [inicio, setInicio] = useState(turno?.inicio_min ?? lugar!.inicio);
  /** Null mientras nadie la toca: se propone la que entra en el hueco. */
  const [duracion, setDuracion] = useState<number | null>(turno ? turno.fin_min - turno.inicio_min : null);
  const [puedeSaltear, setPuedeSaltear] = useState(false);

  const esPartido = tipo === "partido";
  const cancha = canchas.find((c) => c.id === elegidas[0]);
  const horario = horarios.find((h) => h.dia === diaSemana(fecha) && h.abierto);
  const cierra = horario?.cierra_min ?? 1440;

  const siguiente = Math.min(
    cierra,
    ...turnos
      .filter((t) => t.id !== turno?.id && t.cancha_id === elegidas[0] && t.fecha === fecha && t.inicio_min >= inicio)
      .map((t) => t.inicio_min),
  );
  const duraciones = [
    ...new Set(
      tarifas
        .filter((t) => t.deporte === cancha?.deporte && (!t.cancha_id || t.cancha_id === cancha?.id))
        .map((t) => t.duracion_min),
    ),
  ].sort((a, b) => a - b);
  const entran = duraciones.filter((d) => inicio + d <= siguiente);
  const propuesta = esPartido
    ? entran.includes(DURACION_HABITUAL)
      ? DURACION_HABITUAL
      : (entran.at(-1) ?? duraciones[0] ?? DURACION_CLASE)
    : DURACION_CLASE;
  const valida = duracion !== null && (!esPartido || duraciones.includes(duracion)) ? duracion : propuesta;
  const fin = Math.min(inicio + valida, Math.max(cierra, inicio + 30));

  const inicios = horario ? pasos(horario.abre_min, horario.cierra_min - 30, intervalo) : [];
  if (!inicios.includes(inicio)) inicios.unshift(inicio);
  const activas = canchas.filter((c) => c.activa || c.id === turno?.cancha_id);

  async function guardar(datos: FormData): Promise<ResultadoTurno> {
    const resultado = turno ? await editarTurno(turno.id, datos) : await cargarTurno(datos);
    setPuedeSaltear(resultado.puedeSaltear ?? false);
    if (resultado.ok) listo(resultado.ok, fecha);
    return resultado;
  }

  return (
    <Formulario accion={(_, datos) => guardar(datos)} className="grid gap-5">
      {!turno && (
        <Fichas
          nombre="clase-de-turno"
          etiqueta="Qué cargás"
          opciones={[
            ["partido", "Reserva"],
            ["bloqueo", "Bloqueo"],
          ]}
          valor={esPartido ? "partido" : "bloqueo"}
          cambiar={(v) => {
            setTipo(v === "partido" ? "partido" : "clase");
            setElegidas(elegidas.slice(0, 1));
            setDuracion(null);
          }}
        />
      )}
      <input type="hidden" name="tipo" value={tipo} />
      <input type="hidden" name="fin" value={fin} />

      {esPartido ? (
        <ElegirSocio
          inicial={turno?.socio ?? null}
          nombre={turno?.nombre ?? ""}
          telefono={turno?.telefono ? mostrarTelefono(turno.telefono) : ""}
        />
      ) : (
        <>
          {!turno && (
            <Fichas
              nombre="motivo"
              etiqueta="Motivo"
              opciones={BLOQUEOS.map((t) => [t, TIPOS_TURNO[t]])}
              valor={tipo}
              cambiar={(v) => setTipo(v as TipoTurno)}
            />
          )}
          <Campo nombre="nombre" etiqueta="Título" defaultValue={turno?.nombre} placeholder="Por ejemplo, Clase de Marcos" />
        </>
      )}

      {esPartido || turno ? (
        <Selector nombre="canchas" etiqueta="Cancha" value={elegidas[0]} onChange={(e) => setElegidas([e.target.value])}>
          {activas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </Selector>
      ) : (
        <VariasCanchas canchas={activas} elegidas={elegidas} cambiar={setElegidas} />
      )}

      <div className="grid grid-cols-2 gap-3">
        <Campo
          nombre="fecha"
          etiqueta="Fecha"
          type="date"
          min={turno && turno.fecha < hoy ? turno.fecha : hoy}
          max={sumarDias(hoy, 180)}
          value={fecha}
          onChange={(e) => setFecha(e.target.value || fecha)}
        />
        <Selector nombre="inicio" etiqueta="Empieza" value={inicio} onChange={(e) => setInicio(Number(e.target.value))}>
          {inicios.map((m) => (
            <option key={m} value={m}>
              {hora(m)}
            </option>
          ))}
        </Selector>
      </div>
      {!horario && <p className="text-sm font-medium text-rojo">El club está cerrado ese día.</p>}

      {esPartido ? (
        <>
          <Fichas
            nombre="duracion"
            etiqueta="Duración"
            opciones={duraciones.map((d) => [String(d), `${d} min`])}
            valor={String(valida)}
            cambiar={(v) => setDuracion(Number(v))}
          />
          <Precio key={`${elegidas[0]} ${fecha} ${inicio} ${fin}`} cancha={elegidas[0]} fecha={fecha} inicio={inicio} fin={fin} />
        </>
      ) : (
        <Selector nombre="hasta" etiqueta="Termina" value={fin} onChange={(e) => setDuracion(Number(e.target.value) - inicio)}>
          {pasos(inicio + 30, Math.max(cierra, inicio + 30), 30).map((m) => (
            <option key={m} value={m}>
              {hora(m)}
            </option>
          ))}
        </Selector>
      )}

      {!turno && (
        <Interruptor
          nombre="semanal"
          etiqueta="Repetir todas las semanas"
          ayuda={esPartido ? "Turno fijo, el mismo día y hora" : "El mismo día y hora"}
          marcado={false}
        />
      )}
      <Campo nombre="nota" etiqueta="Nota interna (opcional)" defaultValue={turno?.nota} ayuda="Solo la ve el equipo del club." />
      <Aviso />
      {puedeSaltear && <Interruptor nombre="saltear" etiqueta="Cargar igual los que están libres" marcado={false} />}
      <Enviar>{turno ? "Guardar cambios" : esPartido ? "Cargar reserva" : "Bloquear"}</Enviar>
    </Formulario>
  );
}

function pasos(desde: number, hasta: number, cada: number): number[] {
  const lista = [];
  for (let m = desde; m <= hasta; m += cada) lista.push(m);
  return lista;
}

function Precio({ cancha, fecha, inicio, fin }: { cancha: string; fecha: string; inicio: number; fin: number }) {
  const [precio, setPrecio] = useState<{ precio: number; sena: number } | null | undefined>();
  useEffect(() => {
    let vigente = true;
    cotizarTurno(cancha, fecha, inicio, fin).then((p) => vigente && setPrecio(p));
    return () => {
      vigente = false;
    };
  }, [cancha, fecha, inicio, fin]);
  return (
    <p className="flex min-h-14 items-center justify-between rounded-2xl bg-fondo px-4 py-3" aria-live="polite">
      {precio ? (
        <>
          <span className="titular text-2xl">{pesos(precio.precio)}</span>
          <span className="text-sm text-suave">Seña {pesos(precio.sena)}</span>
        </>
      ) : (
        <span className="text-sm text-suave">{precio === null ? "No hay un precio cargado para esa duración" : "Calculando el precio…"}</span>
      )}
    </p>
  );
}

const ficha =
  "flex min-h-11 cursor-pointer items-center rounded-xl border border-linea px-4 text-sm font-semibold hover:border-tinta/30 has-checked:border-tinta has-checked:bg-tinta has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-padel";

function Fichas({
  nombre,
  etiqueta,
  opciones,
  valor,
  cambiar,
}: {
  nombre: string;
  etiqueta: string;
  opciones: [string, string][];
  valor: string;
  cambiar: (valor: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{etiqueta}</legend>
      <div className="flex flex-wrap gap-2">
        {opciones.map(([v, texto]) => (
          <label key={v} className={ficha}>
            <input type="radio" name={nombre} value={v} checked={v === valor} onChange={() => cambiar(v)} className="sr-only" />
            {texto}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function VariasCanchas({
  canchas,
  elegidas,
  cambiar,
}: {
  canchas: CanchaBreve[];
  elegidas: string[];
  cambiar: (ids: string[]) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">Canchas</legend>
      <div className="flex flex-wrap gap-2">
        {canchas.map((c) => (
          <label key={c.id} className={ficha}>
            <input
              type="checkbox"
              name="canchas"
              value={c.id}
              checked={elegidas.includes(c.id)}
              onChange={(e) => cambiar(e.target.checked ? [...elegidas, c.id] : elegidas.filter((id) => id !== c.id))}
              className="sr-only"
            />
            {c.nombre}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
