import type { Metadata } from "next";
import { Confirmar } from "@/components/confirmar";
import { clasesTarjeta } from "@/components/estilos";
import { Aviso, Campo, Enviar, Formulario, Selector } from "@/components/formulario";
import { exigirDueno } from "@/lib/club";
import { ROLES } from "@/lib/formato";
import { cambiarRol, invitar, sacarDelEquipo } from "../acciones";

export const metadata: Metadata = { title: "Equipo" };

export default async function Equipo() {
  const { club, supabase } = await exigirDueno();
  const { data: equipo } = await supabase
    .from("personal")
    .select("*")
    .eq("club_id", club.id)
    .order("creado_en")
    .throwOnError();
  return (
    <div className="grid max-w-3xl gap-5">
      <ul className={`${clasesTarjeta} divide-y divide-linea`}>
        {equipo.map((p) => {
          const otro = p.rol === "dueno" ? "encargado" : "dueno";
          return (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
              <div className="min-w-0">
                <p className="font-semibold">
                  {p.nombre} <span className="font-normal text-suave">· {ROLES[p.rol]}</span>
                </p>
                <p className="truncate text-sm text-suave">
                  {p.email}
                  {!p.user_id && " · Falta que cree su cuenta"}
                </p>
              </div>
              <div className="-mx-3 flex flex-wrap sm:mx-0">
                <Confirmar
                  accion={cambiarRol.bind(null, p.id, otro)}
                  pregunta={`¿Pasa a ser ${ROLES[otro].toLowerCase()}?`}
                  peligro={false}
                >
                  Cambiar rol
                </Confirmar>
                <Confirmar accion={sacarDelEquipo.bind(null, p.id)} pregunta="¿Sacar del equipo?">
                  Sacar
                </Confirmar>
              </div>
            </li>
          );
        })}
      </ul>
      <Formulario accion={invitar} className={`${clasesTarjeta} grid gap-5 p-6 sm:grid-cols-2 sm:p-8`}>
        <div className="sm:col-span-2">
          <h2 className="titular text-2xl">Sumar a alguien</h2>
          <p className="mt-1 text-suave">
            El encargado maneja los socios. El dueño, además, cambia canchas, precios y equipo.
          </p>
        </div>
        <Campo nombre="nombre" etiqueta="Nombre" />
        <Campo nombre="email" etiqueta="Correo" type="email" ayuda="Tiene que crear su cuenta con este mismo correo." />
        <Selector nombre="rol" etiqueta="Rol" defaultValue="encargado">
          <option value="encargado">Encargado</option>
          <option value="dueno">Dueño</option>
        </Selector>
        <div className="grid justify-items-start gap-4 sm:col-span-2">
          <Aviso />
          <Enviar>Sumar al equipo</Enviar>
        </div>
      </Formulario>
    </div>
  );
}
