"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { clasesBoton, clasesTarjeta } from "@/components/estilos";
import { ahoraEn, diaSemana, fechaCorta, fechaLarga, rangoSemana, sumarDias } from "@/lib/fechas";
import { hora, TIPOS_TURNO } from "@/lib/formato";
import type { TipoTurno } from "@/lib/supabase/tipos";
import { DetalleTurno } from "./detalle";
import { useEnVivo } from "./en-vivo";
import { FormularioTurno } from "./formulario";
import { Lateral } from "./lateral";
import { type Configuracion, type Lugar, titular, type Turno } from "./tipos";

const ALTO_MEDIA_HORA = 2; // rem

const COLORES: Record<TipoTurno, string> = {
  partido: "bg-padel text-white",
  clase: "bg-[#dbe6ff] text-[#12378f]",
  torneo: "bg-tinta text-white",
  otro: "bg-[#dfe4ec] text-tinta",
};

type Abierto = { nuevo: Lugar } | { turno: string } | null;

type Props = Configuracion & {
  clubId: string;
  zona: string;
  ahora: { fecha: string; min: number };
  fecha: string;
  dias: string[];
  /** La cancha de la vista por semana; null en la vista por día. */
  canchaSemana: string | null;
  turnos: Turno[];
};

export function Grilla({ clubId, zona, ahora: ahoraInicial, fecha, dias, canchaSemana, turnos, ...config }: Props) {
  const { canchas, horarios, intervalo } = config;
  const router = useRouter();
  const enVivo = useEnVivo(clubId);
  const [ahora, setAhora] = useState(ahoraInicial);
  const [abierto, setAbierto] = useState<Abierto>(null);
  const [aviso, setAviso] = useState("");
  const marco = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reloj = setInterval(() => setAhora(ahoraEn(zona)), 30_000);
    return () => clearInterval(reloj);
  }, [zona]);

  useEffect(() => {
    if (!aviso) return;
    const espera = setTimeout(() => setAviso(""), 6000);
    return () => clearTimeout(espera);
  }, [aviso]);

  const semana = canchaSemana !== null;
  const horarioDe = (f: string) => horarios.find((h) => h.dia === diaSemana(f) && h.abierto);
  const abiertos = dias.flatMap((f) => horarioDe(f) ?? []);
  // Si cambió el horario del club, los turnos que quedaron afuera se ven igual.
  const desde = Math.floor(Math.min(...abiertos.map((h) => h.abre_min), ...turnos.map((t) => t.inicio_min), 1380) / 60) * 60;
  const hasta = Math.max(...abiertos.map((h) => h.cierra_min), ...turnos.map((t) => t.fin_min), desde + 60);
  const alto = (min: number) => `${(min / 30) * ALTO_MEDIA_HORA}rem`;

  const columnas = semana
    ? dias.map((f) => ({ clave: f, cancha: canchaSemana, fecha: f }))
    : canchas
        .filter((c) => c.activa || turnos.some((t) => t.cancha_id === c.id))
        .map((c) => ({ clave: c.id, cancha: c.id, fecha }));

  const direccion = (f: string, cambios: { semana?: boolean; cancha?: string } = {}) => {
    const params = new URLSearchParams({ fecha: f });
    if (cambios.semana ?? semana) {
      params.set("vista", "semana");
      const cancha = cambios.cancha ?? canchaSemana;
      if (cancha) params.set("cancha", cancha);
    }
    return `/panel/grilla?${params}`;
  };

  // Al abrir el día de hoy, la grilla arranca cerca de la hora actual.
  const minutoInicial = dias.includes(ahoraInicial.fecha) ? ahoraInicial.min : desde;
  const inicioScroll = useRef(((minutoInicial - desde - 60) / 30) * ALTO_MEDIA_HORA);
  useEffect(() => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    marco.current?.scrollTo({ top: Math.max(0, inicioScroll.current * rem) });
  }, []);

  function abrirNuevo() {
    const f = dias.includes(ahora.fecha) || fecha < ahora.fecha ? ahora.fecha : fecha;
    const abre = horarioDe(f)?.abre_min ?? 480;
    const proximo = f === ahora.fecha ? Math.ceil(ahora.min / intervalo) * intervalo : abre;
    const cancha = canchaSemana ?? canchas.find((c) => c.activa)?.id;
    if (cancha) setAbierto({ nuevo: { cancha, fecha: f, inicio: Math.min(Math.max(proximo, abre), 1380) } });
  }

  function terminar(mensaje: string, dia?: string) {
    setAbierto(null);
    setAviso(mensaje);
    if (dia && !dias.includes(dia)) router.push(direccion(dia));
  }

  const elegido = abierto && "turno" in abierto ? turnos.find((t) => t.id === abierto.turno) : undefined;
  const paso = semana ? 7 : 1;

  return (
    <>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="titular text-2xl sm:text-3xl">{semana ? `Semana del ${rangoSemana(dias)}` : fechaLarga(fecha)}</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-suave">
            <span aria-hidden className={`size-2 rounded-full ${enVivo ? "bg-verde" : "bg-[#a9b4c4]"}`} />
            {enVivo ? "En vivo" : "Conectando…"}
            <span role="status" className="font-medium text-verde">
              {aviso}
            </span>
          </p>
        </div>
        <button type="button" onClick={abrirNuevo} className={`${clasesBoton.principal} max-sm:w-full`}>
          Cargar turno
        </button>
      </header>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl border border-linea bg-white" role="group" aria-label="Fecha">
          <Link href={direccion(sumarDias(fecha, -paso))} aria-label={semana ? "Semana anterior" : "Día anterior"} className="grid size-11 place-items-center rounded-l-xl hover:bg-fondo">
            <Flecha lado="izquierda" />
          </Link>
          <Link href={direccion(ahora.fecha)} className="grid h-11 place-items-center border-x border-linea px-4 text-sm font-semibold hover:bg-fondo">
            Hoy
          </Link>
          <Link href={direccion(sumarDias(fecha, paso))} aria-label={semana ? "Semana siguiente" : "Día siguiente"} className="grid size-11 place-items-center rounded-r-xl hover:bg-fondo">
            <Flecha lado="derecha" />
          </Link>
        </div>
        <input
          type="date"
          aria-label="Ir a una fecha"
          value={fecha}
          onChange={(e) => e.target.value && router.push(direccion(e.target.value))}
          className="h-11 min-w-0 rounded-xl border border-linea bg-white px-3 text-sm font-semibold max-sm:flex-1"
        />
        <nav aria-label="Vista" className="flex rounded-xl border border-linea bg-white p-1">
          {[false, true].map((s) => (
            <Link
              key={String(s)}
              href={direccion(fecha, { semana: s })}
              aria-current={s === semana ? "page" : undefined}
              className="grid h-9 place-items-center rounded-lg px-4 text-sm font-semibold text-suave hover:text-tinta aria-[current]:bg-tinta aria-[current]:text-white"
            >
              {s ? "Semana" : "Día"}
            </Link>
          ))}
        </nav>
        {semana && (
          <select
            aria-label="Cancha"
            value={canchaSemana}
            onChange={(e) => router.push(direccion(fecha, { cancha: e.target.value }))}
            className="h-11 rounded-xl border border-linea bg-white pr-10 pl-4 text-sm font-semibold"
          >
            {canchas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        )}
      </div>

      <div ref={marco} className={`${clasesTarjeta} relative isolate h-[calc(100dvh-20rem)] min-h-96 overflow-auto sm:h-[calc(100dvh-14rem)]`}>
        <div className="grid min-w-max" style={{ gridTemplateColumns: `3.5rem repeat(${columnas.length}, minmax(7rem, 1fr))` }}>
          <div className="sticky top-0 left-0 z-30 border-b border-linea bg-white" />
          {columnas.map(({ clave, cancha, fecha: f }) => (
            <div key={clave} className="sticky top-0 z-20 border-b border-l border-linea bg-white px-2 py-3 text-center text-sm font-bold">
              {semana ? (
                <Link
                  href={direccion(f, { semana: false })}
                  className={`rounded-lg px-2 py-1 hover:underline ${f === ahora.fecha ? "bg-acento text-sobre-acento" : ""}`}
                >
                  {fechaCorta(f)}
                </Link>
              ) : (
                canchas.find((c) => c.id === cancha)?.nombre
              )}
            </div>
          ))}

          <div className="sticky left-0 z-20 bg-white" style={{ height: alto(hasta - desde) }}>
            {Array.from({ length: Math.ceil((hasta - desde) / 60) }, (_, i) => (
              <span
                key={i}
                className={`absolute right-2 text-xs text-suave tabular-nums ${i ? "-translate-y-1/2" : "translate-y-1"}`}
                style={{ top: alto(i * 60) }}
              >
                {hora(desde + i * 60)}
              </span>
            ))}
          </div>

          {columnas.map(({ clave, cancha, fecha: f }) => {
            const horario = horarioDe(f);
            const activa = canchas.find((c) => c.id === cancha)?.activa;
            const pasado = f < ahora.fecha;
            const nombre = canchas.find((c) => c.id === cancha)?.nombre;
            return (
              <div key={clave} className="relative border-l border-linea bg-fondo" style={{ height: alto(hasta - desde) }}>
                {horario && (
                  <div
                    className="absolute inset-x-0 bg-white"
                    style={{
                      top: alto(horario.abre_min - desde),
                      height: alto(horario.cierra_min - horario.abre_min),
                      backgroundImage: "linear-gradient(var(--color-linea) 1px, transparent 1px)",
                      backgroundSize: `100% ${alto(60)}`,
                      backgroundPositionY: alto((60 - (horario.abre_min % 60)) % 60),
                    }}
                  >
                    {activa &&
                      !pasado &&
                      Array.from({ length: Math.floor((horario.cierra_min - horario.abre_min) / intervalo) }, (_, i) => {
                        const inicio = horario.abre_min + i * intervalo;
                        // El teclado entra por "Cargar turno": acá serían cientos de paradas.
                        return (
                          <button
                            key={inicio}
                            type="button"
                            tabIndex={-1}
                            aria-label={`Cargar en ${nombre}, ${fechaCorta(f)} a las ${hora(inicio)}`}
                            onClick={() => setAbierto({ nuevo: { cancha, fecha: f, inicio } })}
                            className="absolute inset-x-0.5 cursor-pointer rounded-lg text-xs font-semibold text-transparent hover:bg-acento/50 hover:text-tinta"
                            style={{ top: alto(inicio - horario.abre_min), height: alto(intervalo) }}
                          >
                            {hora(inicio)}
                          </button>
                        );
                      })}
                  </div>
                )}
                {turnos
                  .filter((t) => t.cancha_id === cancha && t.fecha === f)
                  .map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setAbierto({ turno: t.id })}
                      className={`absolute inset-x-0.5 flex cursor-pointer flex-col overflow-clip rounded-lg px-2 py-1 text-left text-xs leading-tight transition hover:brightness-110 ${COLORES[t.tipo]} ${
                        f < ahora.fecha || (f === ahora.fecha && t.fin_min <= ahora.min) ? "opacity-55" : ""
                      }`}
                      style={{ top: `calc(${alto(t.inicio_min - desde)} + 1px)`, height: `calc(${alto(t.fin_min - t.inicio_min)} - 2px)` }}
                    >
                      {/* En los turnos largos el texto acompaña al bajar por la grilla. */}
                      <span className="sticky top-13 flex flex-col">
                        <span className="line-clamp-2 shrink-0 text-[0.8125rem] font-bold">{titular(t) || TIPOS_TURNO[t.tipo]}</span>
                        <span className="tabular-nums">
                          {hora(t.inicio_min)} a {hora(t.fin_min)}
                        </span>
                        {(t.turno_fijo_id || t.tipo !== "partido") && (
                          <span>{[t.tipo !== "partido" && titular(t) && TIPOS_TURNO[t.tipo], t.turno_fijo_id && "Fijo"].filter(Boolean).join(" · ")}</span>
                        )}
                      </span>
                    </button>
                  ))}
                {f === ahora.fecha && ahora.min >= desde && ahora.min <= hasta && (
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-rojo" style={{ top: alto(ahora.min - desde) }} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {abierto && (
        <Lateral
          titulo={"nuevo" in abierto ? "Cargar turno" : elegido ? titular(elegido) || TIPOS_TURNO[elegido.tipo] : "Turno"}
          cerrar={() => setAbierto(null)}
        >
          {"nuevo" in abierto ? (
            <FormularioTurno lugar={abierto.nuevo} turnos={turnos} hoy={ahora.fecha} listo={terminar} {...config} />
          ) : elegido ? (
            <DetalleTurno turno={elegido} turnos={turnos} hoy={ahora.fecha} listo={terminar} {...config} />
          ) : (
            <p className="text-suave">Este turno se canceló o se movió recién.</p>
          )}
        </Lateral>
      )}
    </>
  );
}

function Flecha({ lado }: { lado: "izquierda" | "derecha" }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={lado === "izquierda" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
    </svg>
  );
}
