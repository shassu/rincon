import type { Metadata } from "next";
import { clasesTarjeta } from "@/components/estilos";
import { Aviso, Campo, Enviar, Formulario, Selector } from "@/components/formulario";
import { exigirDueno } from "@/lib/club";
import { guardarClub } from "./acciones";

export const metadata: Metadata = { title: "El club" };

export default async function ConfiguracionClub() {
  const { club } = await exigirDueno();
  return (
    <Formulario accion={guardarClub} className={`${clasesTarjeta} grid max-w-3xl gap-5 p-6 sm:grid-cols-2 sm:p-8`}>
      <Campo nombre="nombre" etiqueta="Nombre" defaultValue={club.nombre} />
      <Campo nombre="ciudad" etiqueta="Ciudad" defaultValue={club.ciudad} />
      <Campo nombre="direccion" etiqueta="Dirección" defaultValue={club.direccion} ayuda="Se muestra en la página del club." />
      <Campo nombre="telefono" etiqueta="Teléfono" type="tel" defaultValue={club.telefono} ayuda="Se muestra en la página del club." />
      <Campo nombre="color_principal" etiqueta="Color principal" type="color" defaultValue={club.color_principal} ayuda="La barra del panel." />
      <Campo nombre="color_acento" etiqueta="Color de acento" type="color" defaultValue={club.color_acento} ayuda="Los botones." />
      <Selector
        nombre="intervalo_inicio_min"
        etiqueta="Los turnos pueden empezar"
        defaultValue={club.intervalo_inicio_min}
        className="sm:col-span-2"
      >
        <option value="15">Cada 15 minutos</option>
        <option value="30">Cada media hora</option>
        <option value="60">Solo en punto</option>
      </Selector>
      <div className="grid justify-items-start gap-4 sm:col-span-2">
        <Aviso />
        <Enviar>Guardar</Enviar>
      </div>
    </Formulario>
  );
}
