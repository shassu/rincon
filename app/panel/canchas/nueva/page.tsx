import type { Metadata } from "next";
import { Encabezado } from "@/components/varios";
import { exigirDueno } from "@/lib/club";
import { FormularioCancha } from "../formulario";

export const metadata: Metadata = { title: "Agregar cancha" };

export default async function NuevaCancha() {
  await exigirDueno();
  return (
    <>
      <Encabezado titulo="Agregar cancha" />
      <FormularioCancha />
    </>
  );
}
