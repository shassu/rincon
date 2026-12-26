import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Confirmar } from "@/components/confirmar";
import { exigirDueno } from "@/lib/club";
import { leerId } from "@/lib/ids";
import { borrarTarifa } from "../../acciones";
import { FormularioTarifa } from "../formulario";

export const metadata: Metadata = { title: "Editar precio" };

export default async function EditarTarifa({ params }: PageProps<"/panel/configuracion/precios/[id]">) {
  const id = await leerId(params);
  const { club, supabase } = await exigirDueno();
  const [{ data: tarifa }, { data: canchas }] = await Promise.all([
    supabase.from("tarifas").select("*").eq("club_id", club.id).eq("id", id).maybeSingle().throwOnError(),
    supabase.from("canchas").select("id, nombre").eq("club_id", club.id).order("orden").throwOnError(),
  ]);
  if (!tarifa) notFound();
  return (
    <div className="grid justify-items-start gap-5">
      <div className="w-full">
        <FormularioTarifa tarifa={tarifa} canchas={canchas} />
      </div>
      <Confirmar accion={borrarTarifa.bind(null, id)} pregunta="¿Borrar este precio?">
        Borrar precio
      </Confirmar>
    </div>
  );
}
