import Link from "next/link";
import { clasesBoton, clasesTarjeta } from "@/components/estilos";
import { Aviso, Campo, Enviar, Formulario, Selector } from "@/components/formulario";
import { OpcionesHora } from "@/components/varios";
import { DEPORTES, DIAS, SEMANA } from "@/lib/formato";
import type { Cancha, Tarifa } from "@/lib/supabase/tipos";
import { guardarTarifa } from "../acciones";

export function FormularioTarifa({ tarifa, canchas }: { tarifa?: Tarifa; canchas: Pick<Cancha, "id" | "nombre">[] }) {
  return (
    <Formulario
      accion={guardarTarifa.bind(null, tarifa?.id ?? null)}
      className={`${clasesTarjeta} grid max-w-3xl gap-5 p-6 sm:grid-cols-2 sm:p-8`}
    >
      <Selector nombre="deporte" etiqueta="Deporte" defaultValue={tarifa?.deporte}>
        {Object.entries(DEPORTES).map(([valor, nombre]) => (
          <option key={valor} value={valor}>
            {nombre}
          </option>
        ))}
      </Selector>
      <Selector nombre="duracion_min" etiqueta="Duración" defaultValue={tarifa?.duracion_min ?? 90}>
        {[30, 60, 90, 120, 150, 180, 210, 240].map((m) => (
          <option key={m} value={m}>
            {m} minutos
          </option>
        ))}
      </Selector>
      <Campo
        nombre="precio"
        etiqueta="Precio en pesos"
        inputMode="numeric"
        defaultValue={tarifa?.precio.toLocaleString("es-AR")}
        placeholder="56.000"
      />
      <Campo
        nombre="sena_pct"
        etiqueta="Seña (% del precio)"
        type="number"
        min={0}
        max={100}
        defaultValue={tarifa?.sena_pct ?? 25}
      />
      <fieldset className="grid gap-5 rounded-2xl bg-fondo p-5 sm:col-span-2 sm:grid-cols-2">
        <legend className="float-left mb-1 font-semibold sm:col-span-2">Cuándo vale</legend>
        <div className="clear-both flex flex-wrap gap-2 sm:col-span-2">
          {SEMANA.map((d) => (
            <label
              key={d}
              className="cursor-pointer rounded-xl border border-linea bg-white px-4 py-2.5 text-sm font-semibold has-checked:border-padel has-checked:bg-padel has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-padel"
            >
              <input
                type="checkbox"
                name="dias"
                value={d}
                defaultChecked={tarifa?.dias.includes(d) ?? true}
                className="sr-only"
              />
              {DIAS[d]}
            </label>
          ))}
        </div>
        <Selector nombre="desde_min" etiqueta="Turnos que empiezan desde" defaultValue={tarifa?.desde_min ?? 0}>
          <OpcionesHora desde={0} hasta={1410} />
        </Selector>
        <Selector nombre="hasta_min" etiqueta="Y antes de" defaultValue={tarifa?.hasta_min ?? 1440}>
          <OpcionesHora desde={30} hasta={1440} />
        </Selector>
        <Selector
          nombre="cancha_id"
          etiqueta="Cancha"
          defaultValue={tarifa?.cancha_id ?? ""}
          className="sm:col-span-2"
        >
          <option value="">Todas las de ese deporte</option>
          {canchas.map((c) => (
            <option key={c.id} value={c.id}>
              Solo {c.nombre}
            </option>
          ))}
        </Selector>
      </fieldset>
      <div className="grid gap-4 sm:col-span-2">
        <Aviso />
        <div className="flex gap-3">
          <Enviar>Guardar precio</Enviar>
          <Link href="/panel/configuracion/precios" className={clasesBoton.secundario}>
            Cancelar
          </Link>
        </div>
      </div>
    </Formulario>
  );
}
