import type { Metadata } from "next";
import { Encabezado } from "@/components/varios";
import { FormularioSocio } from "../formulario";

export const metadata: Metadata = { title: "Agregar socio" };

export default function NuevoSocio() {
  return (
    <div className="max-w-3xl">
      <Encabezado titulo="Agregar socio" />
      <FormularioSocio />
    </div>
  );
}
