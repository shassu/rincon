import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Encabezado } from "@/components/varios";
import { exigirDueno } from "@/lib/club";
import { leerId } from "@/lib/ids";
import { FormularioCancha } from "../formulario";

export const metadata: Metadata = { title: "Editar cancha" };

export default async function EditarCancha({ params }: PageProps<"/panel/canchas/[id]">) {
  const id = await leerId(params);
  const { club, supabase } = await exigirDueno();
  const { data: cancha } = await supabase
    .from("canchas")
    .select("*")
    .eq("club_id", club.id)
    .eq("id", id)
    .maybeSingle()
    .throwOnError();
  if (!cancha) notFound();
  return (
    <>
      <Encabezado titulo={cancha.nombre} />
      <FormularioCancha cancha={cancha} />
    </>
  );
}
