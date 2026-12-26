import type { Metadata } from "next";
import { clasesEntrada, clasesTarjeta } from "@/components/estilos";
import { Aviso, Enviar, Formulario } from "@/components/formulario";
import { OpcionesHora } from "@/components/varios";
import { exigirDueno } from "@/lib/club";
import { DIAS, SEMANA } from "@/lib/formato";
import { guardarHorarios } from "../acciones";

export const metadata: Metadata = { title: "Horarios" };

export default async function Horarios() {
  const { club, supabase } = await exigirDueno();
  const { data } = await supabase.from("horarios").select("*").eq("club_id", club.id).throwOnError();
  return (
    <Formulario accion={guardarHorarios} className={`${clasesTarjeta} max-w-3xl p-6 sm:p-8`}>
      <div className="divide-y divide-linea">
        {SEMANA.map((dia) => {
          const h = data.find((x) => x.dia === dia);
          const nombre = DIAS[dia];
          return (
            <div key={dia} className="group grid grid-cols-2 items-center gap-3 py-4 first:pt-0 sm:grid-cols-[1fr_9rem_9rem]">
              <label className="col-span-2 flex cursor-pointer items-center gap-4 sm:col-span-1">
                <input type="checkbox" name={`abierto-${dia}`} defaultChecked={h?.abierto ?? false} className="interruptor" />
                <span className="font-semibold">{nombre}</span>
                <span className="text-sm text-suave group-has-[input:checked]:hidden">Cerrado</span>
              </label>
              <select
                name={`abre-${dia}`}
                defaultValue={h?.abre_min ?? 480}
                aria-label={`${nombre}: abre`}
                className={`${clasesEntrada} group-not-has-[input:checked]:opacity-40`}
              >
                <OpcionesHora desde={0} hasta={1410} />
              </select>
              <select
                name={`cierra-${dia}`}
                defaultValue={h?.cierra_min ?? 1440}
                aria-label={`${nombre}: cierra`}
                className={`${clasesEntrada} group-not-has-[input:checked]:opacity-40`}
              >
                <OpcionesHora desde={30} hasta={1440} />
              </select>
            </div>
          );
        })}
      </div>
      <div className="mt-4 grid justify-items-start gap-4">
        <Aviso />
        <Enviar>Guardar horarios</Enviar>
      </div>
    </Formulario>
  );
}
