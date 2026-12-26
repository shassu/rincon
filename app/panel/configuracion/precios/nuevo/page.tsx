import type { Metadata } from "next";
import { exigirDueno } from "@/lib/club";
import { FormularioTarifa } from "../formulario";

export const metadata: Metadata = { title: "Agregar precio" };

export default async function NuevaTarifa() {
  const { club, supabase } = await exigirDueno();
  const { data: canchas } = await supabase
    .from("canchas")
    .select("id, nombre")
    .eq("club_id", club.id)
    .order("orden")
    .throwOnError();
  return <FormularioTarifa canchas={canchas} />;
}
