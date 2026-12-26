import type { Metadata } from "next";
import { clasesTarjeta } from "@/components/estilos";
import { Aviso, Campo, Enviar, Formulario } from "@/components/formulario";
import { cambiarClave } from "../acciones";

export const metadata: Metadata = { title: "Nueva contraseña" };

export default function NuevaClave() {
  return (
    <div className={`${clasesTarjeta} p-6 sm:p-8`}>
      <h1 className="titular mb-6 text-3xl">Elegí tu nueva contraseña</h1>
      <Formulario accion={cambiarClave} className="grid gap-5">
        <Campo
          nombre="clave"
          etiqueta="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          ayuda="Al menos 8 caracteres."
        />
        <Aviso />
        <Enviar>Guardar contraseña</Enviar>
      </Formulario>
    </div>
  );
}
